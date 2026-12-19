import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import { jsonOk, prismaErrorToProblem } from "@/lib/api/problem";

/**
 * GET /api/v1/patients/me/family-members
 * Mengambil daftar anggota keluarga/tanggungan milik akun pasien aktif (UR-P11).
 */
export async function handleListFamilyMembers(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien"], "GET /api/v1/patients/me/family-members");
  if (!auth.ok) return auth.response;

  try {
    const members = await prisma.familyMember.findMany({
      where: { patientId: auth.session.id },
      orderBy: { createdAt: "asc" },
    });

    return jsonOk(
      members.map((m) => ({
        id: m.id,
        patientId: m.patientId,
        name: m.name,
        nik: m.nik,
        relation: m.relation,
        birthDate: m.birthDate.toISOString().split("T")[0],
        createdAt: m.createdAt.toISOString(),
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Anggota Keluarga");
  }
}
