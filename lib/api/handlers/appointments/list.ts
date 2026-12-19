import "server-only";
import { NextRequest } from "next/server";
import { AppointmentStatus, Prisma, TriaseLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";

const VALID_APPOINTMENT_STATUSES = new Set<string>(Object.values(AppointmentStatus));
const VALID_TRIASE_LEVELS = new Set<string>(Object.values(TriaseLevel));

/**
 * GET /api/v1/appointments
 * Mengambil daftar antrean kunjungan sesuai scope RBAC (Anti-BOLA).
 * Mendukung filter `?status=&faskesId=&priority=`.
 */
export async function handleListAppointments(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    "GET /api/v1/appointments"
  );
  if (!auth.ok) return auth.response;

  const searchParams = request.nextUrl.searchParams;
  const statusParam = searchParams.get("status")?.trim();
  const priorityParam = searchParams.get("priority")?.trim();
  const faskesIdParam = searchParams.get("faskesId")?.trim();

  if (statusParam && !VALID_APPOINTMENT_STATUSES.has(statusParam)) {
    return problemResponse({
      slug: "validation-error",
      title: "Invalid Query Parameter",
      status: 422,
      detail: `Status antrean '${statusParam}' tidak dikenal.`,
      instance,
      errors: [{ field: "status", message: "Nilai status antrean tidak valid.", code: "invalid_value" }],
    });
  }

  if (priorityParam && !VALID_TRIASE_LEVELS.has(priorityParam)) {
    return problemResponse({
      slug: "validation-error",
      title: "Invalid Query Parameter",
      status: 422,
      detail: `Skala prioritas triase '${priorityParam}' tidak dikenal (wajib HIJAU, KUNING, atau MERAH).`,
      instance,
      errors: [{ field: "priority", message: "Prioritas triase tidak valid.", code: "invalid_value" }],
    });
  }

  const where: Prisma.AppointmentWhereInput = {};
  if (auth.role === "pasien") {
    where.patientId = auth.session.id;
  } else if (auth.role === "nakes") {
    where.OR = [{ doctorId: auth.session.id }, { dpjpId: auth.session.id }];
  } else if (auth.role === "staf") {
    where.faskesId = auth.session.faskesId || faskesIdParam || undefined;
  } else if (faskesIdParam) {
    where.faskesId = faskesIdParam;
  }

  if (statusParam) {
    where.status = statusParam as AppointmentStatus;
  }
  if (priorityParam) {
    where.triageAssessment = { triaseLevel: priorityParam as TriaseLevel };
  }

  try {
    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: { select: { id: true, name: true, mrn: true, bloodType: true } },
        faskes: { select: { id: true, nama: true, status: true } },
        doctor: { select: { id: true, name: true, specialty: true } },
        dpjp: { select: { id: true, name: true, specialty: true } },
        triageAssessment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(
      appointments.map((apt) => ({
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
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Daftar Antrean Kunjungan");
  }
}
