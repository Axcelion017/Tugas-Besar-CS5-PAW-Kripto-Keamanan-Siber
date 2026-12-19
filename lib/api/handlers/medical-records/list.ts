import "server-only";
import { NextRequest } from "next/server";
import { AppointmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import { jsonOk, prismaErrorToProblem } from "@/lib/api/problem";

/**
 * GET /api/v1/medical-records
 * Daftar rekam medis Zero-Knowledge sesuai scope peran (UR-P06, UR-T03, UR-T04).
 */
export async function handleListMedicalRecords(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "nakes", "admin"],
    "GET /api/v1/medical-records"
  );
  if (!auth.ok) return auth.response;

  const patientIdFilter = request.nextUrl.searchParams.get("patientId")?.trim();
  const where: Prisma.MedicalRecordWhereInput = {};

  if (auth.role === "pasien") {
    where.patientId = auth.session.id;
  } else if (auth.role === "nakes") {
    if (patientIdFilter) where.patientId = patientIdFilter;
    where.OR = [
      { doctorId: auth.session.id },
      {
        patient: {
          accessGrants: {
            some: {
              entityId: auth.session.id,
              isRevoked: false,
              validUntil: { gt: new Date() },
            },
          },
        },
      },
      {
        patient: {
          appointments: {
            some: {
              OR: [{ doctorId: auth.session.id }, { dpjpId: auth.session.id }],
              consentActive: true,
              status: { not: AppointmentStatus.CANCELLED },
            },
          },
        },
      },
    ];
  } else if (patientIdFilter) {
    where.patientId = patientIdFilter;
  }

  try {
    const records = await prisma.medicalRecord.findMany({
      where,
      include: {
        patient: { select: { id: true, name: true, mrn: true, bloodType: true } },
        doctor: { select: { id: true, name: true, specialty: true, strNumber: true } },
        faskes: { select: { id: true, nama: true, kota: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(
      records.map((r) => ({
        id: r.id,
        patientId: r.patientId,
        doctorId: r.doctorId,
        faskesId: r.faskesId,
        appointmentId: r.appointmentId,
        parentRecordId: r.parentRecordId,
        primaryIcd10: r.primaryIcd10,
        diagnosisShort: r.diagnosisShort,
        // Admin hanya menerima metadata non-klinis (Zero-Knowledge Separation of Concerns)
        encryptedPayload: auth.role === "admin" ? null : r.encryptedPayload,
        ivHex: auth.role === "admin" ? null : r.ivHex,
        hmacDigest: r.hmacDigest,
        version: r.version,
        addendumReason: r.addendumReason,
        claimStatus: r.claimStatus,
        isBreakGlass: r.isBreakGlass,
        createdAt: r.createdAt.toISOString(),
        patient: r.patient,
        doctor: r.doctor,
        faskes: r.faskes,
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Rekam Medis");
  }
}
