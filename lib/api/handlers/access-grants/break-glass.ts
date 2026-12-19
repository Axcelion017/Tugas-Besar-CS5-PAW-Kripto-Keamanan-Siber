import "server-only";
import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity, FaskesStatus, GrantEntityType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { BreakGlassApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";

/**
 * POST /api/v1/break-glass
 * Protokol akses darurat IGD (ISO 27799 / HIPAA) khusus peran `nakes`:
 * menerbitkan izin darurat sementara 12 jam secara atomik sekaligus mengirim alarm SIEM `CRITICAL`.
 */
export async function handleCreateBreakGlass(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["nakes"], `POST ${instance}`);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, BreakGlassApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const faskesId = auth.session.faskesId || "FAS-01";
    const [faskes, patient] = await Promise.all([
      prisma.faskes.findUnique({
        where: { id: faskesId },
        select: { id: true, nama: true, status: true },
      }),
      prisma.patient.findUnique({
        where: { id: parsed.data.patientId },
        select: { id: true, name: true, mrn: true },
      }),
    ]);

    if (faskes?.status === FaskesStatus.QUARANTINED) {
      return problemResponse({
        slug: "forbidden",
        title: "Facility Quarantined (Kill-Switch Active)",
        status: 403,
        detail: `Protokol Break-Glass ditolak: ${faskes.nama} sedang berstatus KARANTINA oleh Admin Regulator.`,
        instance,
      });
    }

    if (!patient) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Pasien dengan ID '${parsed.data.patientId}' tidak ditemukan.`,
        instance,
      });
    }

    const meta = extractRequestMeta(request);
    const grantId = `GRANT-BG-${Date.now().toString().slice(-6)}`;
    const validUntil = new Date(Date.now() + 12 * 60 * 60 * 1000);

    const [grant, auditLog] = await prisma.$transaction(async (tx) => {
      const createdGrant = await tx.accessGrant.create({
        data: {
          id: grantId,
          patientId: patient.id,
          entityId: auth.session.id,
          entityName: `${auth.session.name} (Break-Glass IGD)`,
          entityType: GrantEntityType.DOKTER,
          scope: `Akses Darurat IGD (Break-Glass): ${parsed.data.reason}`.slice(0, 100),
          validUntil,
          isRevoked: false,
          isBreakGlass: true,
        },
      });

      const createdAudit = await tx.securityAuditLog.create({
        data: {
          actorId: auth.session.id,
          actorName: auth.session.name,
          actorRole: "nakes",
          action: AuditAction.BREAK_GLASS_ACCESS,
          targetResource: `${instance}/${patient.id}`,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          severity: AuditSeverity.CRITICAL,
          detail: `BREAK-GLASS DIAKTIFKAN: Dokter ${auth.session.name} (${auth.session.id}) membuka akses darurat pasien ${patient.id} (${patient.mrn}). Indikasi klinis: ${parsed.data.reason}.`,
        },
      });

      return [createdGrant, createdAudit] as const;
    });

    safeRevalidate(["/admin/siem-monitor", "/pasien/consent", "/pasien/audit-log"]);

    return jsonOk(
      {
        grantId: grant.id,
        patientId: grant.patientId,
        patientName: patient.name,
        doctorId: auth.session.id,
        isBreakGlass: true,
        validUntil: grant.validUntil.toISOString(),
        auditLogId: auditLog.id,
        severity: auditLog.severity,
      },
      201,
      { Location: `/api/v1/access-grants/${grant.id}` }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Break-Glass IGD");
  }
}
