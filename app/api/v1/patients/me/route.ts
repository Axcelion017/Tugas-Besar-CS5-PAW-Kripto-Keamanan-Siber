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
 * GET /api/v1/patients/me
 * Mengambil profil mandiri pasien yang sedang terautentikasi (Anti-BOLA & Anti-BOPLA).
 */
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  try {
    const patient = await prisma.patient.findUnique({
      where: { id: auth.session.id },
      include: {
        user: { select: { username: true, email: true, status: true } },
        _count: { select: { familyMembers: true } },
      },
    });

    if (!patient) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: "Profil medis pasien tidak ditemukan di basis data.",
        instance,
      });
    }

    return jsonOk({
      id: patient.id,
      username: patient.user.username,
      email: patient.user.email,
      accountStatus: patient.user.status,
      nik: patient.nik,
      name: patient.name,
      mrn: patient.mrn,
      birthDate: patient.birthDate.toISOString().split("T")[0],
      gender: patient.gender,
      bloodType: patient.bloodType,
      allergies: patient.allergies,
      emergencyContactName: patient.emergencyContactName,
      emergencyContactRelation: patient.emergencyContactRelation,
      emergencyContactPhone: patient.emergencyContactPhone,
      familyMembersCount: patient._count.familyMembers,
      createdAt: patient.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Profil Pasien");
  }
}

/**
 * PATCH /api/v1/patients/me
 * Memperbarui profil mandiri pasien (golongan darah, daftar alergi, dan kontak darurat).
 */
export async function PATCH(request: NextRequest) {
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
