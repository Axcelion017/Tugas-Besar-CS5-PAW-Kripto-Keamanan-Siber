import "server-only";
import { NextRequest } from "next/server";
import { AppointmentStatus, AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonObject,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
  zodProblemResponse,
} from "@/lib/api/problem";
import { UpdateAppointmentApiSchema } from "@/lib/validations/api-v1";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { AppointmentRouteParams } from "./get";

/**
 * PATCH /api/v1/appointments/[id]
 * Mengubah jadwal (tanggal/jam/keluhan) antrean yang belum selesai diperiksa.
 */
export async function handleUpdateAppointment(
  request: NextRequest,
  context: AppointmentRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "admin"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Antrean Kunjungan", instance);
  if (!validId.ok) return validId.response;

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const parsed = UpdateAppointmentApiSchema.safeParse(jsonBody.data);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, instance, 422);
  }

  try {
    const existing = await prisma.appointment.findUnique({ where: { id: validId.id } });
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
        detail: `BOLA Guard: Pasien ${auth.session.id} mencoba mengubah antrean ${validId.id} milik pasien ${existing.patientId}.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak berwenang mengubah antrean kunjungan milik pasien lain.",
        instance,
      });
    }

    if (
      existing.status === AppointmentStatus.COMPLETED ||
      existing.status === AppointmentStatus.CANCELLED
    ) {
      return problemResponse({
        slug: "conflict",
        title: "Conflict",
        status: 409,
        detail: `Antrean berstatus ${existing.status} tidak dapat diubah jadwalnya.`,
        instance,
      });
    }

    const updated = await prisma.appointment.update({
      where: { id: validId.id },
      data: {
        ...(parsed.data.tanggal ? { tanggal: new Date(parsed.data.tanggal) } : {}),
        ...(parsed.data.jam ? { jam: parsed.data.jam } : {}),
        ...(parsed.data.keluhanAwal ? { keluhanAwal: parsed.data.keluhanAwal } : {}),
      },
    });

    safeRevalidate(["/pasien", "/pasien/booking", "/staf", "/nakes"]);

    return jsonOk({
      ...updated,
      consentPin: auth.role === "pasien" ? updated.consentPin : null,
      tanggal: updated.tanggal.toISOString(),
      createdAt: updated.createdAt.toISOString(),
      checkInTime: updated.checkInTime ? updated.checkInTime.toISOString() : null,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Antrean Kunjungan");
  }
}
