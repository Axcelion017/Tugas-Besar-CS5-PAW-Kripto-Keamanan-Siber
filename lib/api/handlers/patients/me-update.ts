import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { UpdatePatientProfileApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";

/**
 * PATCH /api/v1/patients/me
 * Memperbarui profil mandiri pasien (golongan darah, daftar alergi, dan kontak darurat).
 */
export async function handleUpdatePatientMe(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpdatePatientProfileApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const existing = await prisma.patient.findUnique({
      where: { id: auth.session.id },
      select: { id: true },
    });

    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: "Profil medis pasien tidak ditemukan di basis data.",
        instance,
      });
    }

    const updated = await prisma.patient.update({
      where: { id: auth.session.id },
      data: {
        ...(parsed.data.bloodType !== undefined ? { bloodType: parsed.data.bloodType } : {}),
        ...(parsed.data.allergies !== undefined ? { allergies: parsed.data.allergies } : {}),
        ...(parsed.data.emergencyContactName !== undefined
          ? { emergencyContactName: parsed.data.emergencyContactName }
          : {}),
        ...(parsed.data.emergencyContactRelation !== undefined
          ? { emergencyContactRelation: parsed.data.emergencyContactRelation }
          : {}),
        ...(parsed.data.emergencyContactPhone !== undefined
          ? { emergencyContactPhone: parsed.data.emergencyContactPhone }
          : {}),
      },
    });

    safeRevalidate(["/pasien", "/pasien/profil"]);

    return jsonOk({
      id: updated.id,
      name: updated.name,
      bloodType: updated.bloodType,
      allergies: updated.allergies,
      emergencyContactName: updated.emergencyContactName,
      emergencyContactRelation: updated.emergencyContactRelation,
      emergencyContactPhone: updated.emergencyContactPhone,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Profil Pasien");
  }
}
