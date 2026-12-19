import "server-only";
import { NextRequest } from "next/server";
import { AppointmentStatus, AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  noContentResponse,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { AppointmentRouteParams } from "./get";

/**
 * DELETE /api/v1/appointments/[id]
 * Menghapus/membatalkan antrean. Mengembalikan HTTP 409 jika sudah selesai atau memiliki RME terkait.
 */
export async function handleDeleteAppointment(
  request: NextRequest,
  context: AppointmentRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "admin"], `DELETE ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Antrean Kunjungan", instance);
  if (!validId.ok) return validId.response;

  try {
    const existing = await prisma.appointment.findUnique({
      where: { id: validId.id },
      include: {
        _count: { select: { medicalRecords: true } },
      },
    });

    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Antrean kunjungan '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (auth.role === "pasien" && existing.patientId !== auth.session.id) {
      const meta = extractRequestMeta(request);
      await recordSecurityAuditBestEffort({
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        action: AuditAction.IDOR_BLOCKED,
        targetResource: instance,
        severity: AuditSeverity.CRITICAL,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        detail: `BOLA Guard: Pasien ${auth.session.id} mencoba menghapus antrean ${validId.id} milik pasien ${existing.patientId}.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak berwenang menghapus antrean milik pasien lain.",
        instance,
      });
    }

    if (existing.status === AppointmentStatus.COMPLETED || existing._count.medicalRecords > 0) {
      return problemResponse({
        slug: "conflict",
        title: "Relational Conflict",
        status: 409,
        detail:
          "Antrean yang telah selesai atau memiliki berkas rekam medis tidak dapat dihapus demi integritas rekam medis (Permenkes 24/2022).",
        instance,
      });
    }

    await prisma.appointment.delete({ where: { id: validId.id } });
    safeRevalidate(["/pasien", "/pasien/booking", "/staf", "/nakes"]);

    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Antrean Kunjungan");
  }
}
