import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";

/**
 * GET /api/v1/patients/me
 * Mengambil profil mandiri pasien yang sedang terautentikasi (Anti-BOLA & Anti-BOPLA).
 */
export async function handleGetPatientMe(request: NextRequest) {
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
