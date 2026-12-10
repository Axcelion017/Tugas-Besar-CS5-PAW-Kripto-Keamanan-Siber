import { NextRequest } from "next/server";
import {
  AuditAction,
  AuditSeverity,
  FaskesStatus,
  GrantEntityType,
  Prisma,
  ReferralStatus,
  ReferralUrgency,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  jsonPaginatedOk,
  parseJsonBody,
  parseQueryParams,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { CreateReferralApiSchema, ReferralsQuerySchema } from "@/lib/validations/api-v1";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";

/**
 * GET /api/v1/referrals
 * Daftar surat rujukan lintas faskes ter-scope otomatis berdasarkan peran (`pasien`/`staf`/`nakes`/`admin`).
 */
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "nakes", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const query = parseQueryParams(request, ReferralsQuerySchema, 400);
  if (!query.ok) return query.response;

  try {
    const { page, limit, status, direction } = query.data;
    const where: Prisma.ReferralWhereInput = {};
    const faskesId = auth.session.faskesId || "FAS-01";

    if (auth.role === "pasien") {
      where.patientId = auth.session.id;
    } else if (auth.role === "nakes" || auth.role === "staf") {
      if (direction === "incoming") {
        where.targetFaskesId = faskesId;
      } else if (direction === "outgoing") {
        where.sourceFaskesId = faskesId;
      } else {
        where.OR = [{ sourceFaskesId: faskesId }, { targetFaskesId: faskesId }];
      }
    }

    if (status) where.status = status as ReferralStatus;

    const [total, rows] = await prisma.$transaction(async (tx) => {
      const count = await tx.referral.count({ where });
      const items = await tx.referral.findMany({
        where,
        include: {
          patient: { select: { id: true, name: true, mrn: true } },
          issuedByDoctor: { select: { id: true, name: true, specialty: true } },
          sourceFaskes: { select: { id: true, nama: true, kota: true } },
          targetFaskes: { select: { id: true, nama: true, kota: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      });
      return [count, items] as const;
    });

    return jsonPaginatedOk(
      rows.map((r) => ({
        ...r,
        validUntil: r.validUntil.toISOString(),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}

/**
 * POST /api/v1/referrals
 * Menerbitkan surat rujukan digital lintas faskes + izin akses faskes tujuan otomatis (30 hari).
 */
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["nakes", "staf", "admin"], `POST ${instance}`);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateReferralApiSchema);
  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const sourceFaskesId = data.sourceFaskesId || auth.session.faskesId || "FAS-01";
  if (sourceFaskesId === data.targetFaskesId) {
    return problemResponse({
      slug: "validation-error",
      title: "Unprocessable Entity",
      status: 422,
      detail: "Faskes tujuan rujukan harus berbeda dari faskes asal.",
      instance,
      errors: [{ field: "targetFaskesId", message: "Tidak boleh merujuk ke faskes yang sama." }],
    });
  }

  try {
    const [patient, sourceFaskes, targetFaskes] = await Promise.all([
      prisma.patient.findUnique({ where: { id: data.patientId }, select: { id: true, name: true } }),
      prisma.faskes.findUnique({ where: { id: sourceFaskesId }, select: { id: true, nama: true, status: true } }),
      prisma.faskes.findUnique({ where: { id: data.targetFaskesId }, select: { id: true, nama: true, status: true } }),
    ]);

    if (!patient) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Pasien '${data.patientId}' tidak ditemukan.`,
        instance,
      });
    }
    if (!sourceFaskes || !targetFaskes) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: "Faskes asal atau faskes tujuan rujukan tidak ditemukan.",
        instance,
      });
    }
    if (sourceFaskes.status === FaskesStatus.QUARANTINED || targetFaskes.status === FaskesStatus.QUARANTINED) {
      return problemResponse({
        slug: "forbidden",
        title: "Facility Quarantined (Kill-Switch Active)",
        status: 403,
        detail: "Penerbitan rujukan ditolak karena faskes asal atau tujuan sedang berstatus KARANTINA.",
        instance,
      });
    }

    const referralId = `REF-${Date.now().toString().slice(-6)}`;
    const grantId = `AG-REF-${Date.now().toString().slice(-5)}`;
    const validUntil = new Date(Date.now() + data.validDays * 24 * 60 * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      await tx.accessGrant.create({
        data: {
          id: grantId,
          patientId: patient.id,
          entityId: targetFaskes.id,
          entityName: targetFaskes.nama,
          entityType: GrantEntityType.FASKES,
          scope: `Rujukan [${data.urgency}] ${data.targetSpecialty}`.slice(0, 100),
          validUntil,
          isRevoked: false,
        },
      });

      return tx.referral.create({
        data: {
          id: referralId,
          patientId: patient.id,
          issuedByDoctorId: auth.role === "nakes" ? auth.session.id : null,
          sourceFaskesId: sourceFaskes.id,
          targetFaskesId: targetFaskes.id,
          targetSpecialty: data.targetSpecialty,
          urgency: data.urgency as ReferralUrgency,
          clinicalSummary: data.clinicalSummary,
          diagnosisIcd10: data.diagnosisIcd10 || null,
          status: ReferralStatus.ISSUED,
          accessGrantId: grantId,
          validUntil,
        },
      });
    });

    const meta = extractRequestMeta(request);
    await recordSecurityAuditBestEffort({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.role,
      action: AuditAction.WRITE_RME,
      targetResource: `${instance}/${referralId}`,
      severity: AuditSeverity.INFO,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      detail: `Surat rujukan ${referralId} diterbitkan ke ${targetFaskes.nama} untuk pasien ${patient.id}.`,
    });

    safeRevalidate(["/nakes/rujukan", "/staf/rujukan", "/pasien/consent"]);

    return jsonOk(
      {
        ...created,
        validUntil: created.validUntil.toISOString(),
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      201,
      { Location: `/api/v1/referrals/${created.id}` }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}
