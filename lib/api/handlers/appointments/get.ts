import "server-only";
import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";

export type AppointmentRouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/appointments/[id]
 * Mengambil detail antrean kunjungan dengan penegakan Anti-BOLA.
 */
export async function handleGetAppointment(
  request: NextRequest,
  context: AppointmentRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    `GET ${instance}`
  );
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Antrean Kunjungan", instance);
  if (!validId.ok) return validId.response;

  try {
    const apt = await prisma.appointment.findUnique({
      where: { id: validId.id },
      include: {
        patient: { select: { id: true, name: true, mrn: true, bloodType: true } },
        faskes: { select: { id: true, nama: true, status: true } },
        doctor: { select: { id: true, name: true, specialty: true } },
        dpjp: { select: { id: true, name: true, specialty: true } },
        triageAssessment: true,
      },
    });

    if (!apt) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Antrean kunjungan '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    const isPasienUnauthorized = auth.role === "pasien" && apt.patientId !== auth.session.id;
    const isNakesUnauthorized =
      auth.role === "nakes" && apt.doctorId !== auth.session.id && apt.dpjpId !== auth.session.id;

    if (isPasienUnauthorized || isNakesUnauthorized) {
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
        detail: `BOLA Guard: ${auth.role} ${auth.session.id} mencoba membaca antrean ${validId.id} milik pasien ${apt.patientId}.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak memiliki wewenang untuk melihat antrean kunjungan ini.",
        instance,
      });
    }

    return jsonOk({
      ...apt,
      consentPin: auth.role === "pasien" ? apt.consentPin : null,
      tanggal: apt.tanggal.toISOString(),
      createdAt: apt.createdAt.toISOString(),
      checkInTime: apt.checkInTime ? apt.checkInTime.toISOString() : null,
      triageAssessment: apt.triageAssessment
        ? {
            ...apt.triageAssessment,
            temperature: Number(apt.triageAssessment.temperature),
            beratBadan: apt.triageAssessment.beratBadan
              ? Number(apt.triageAssessment.beratBadan)
              : null,
            tinggiBadan: apt.triageAssessment.tinggiBadan
              ? Number(apt.triageAssessment.tinggiBadan)
              : null,
            assessedAt: apt.triageAssessment.assessedAt.toISOString(),
          }
        : null,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Antrean Kunjungan");
  }
}
