import "server-only";
import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  noContentResponse,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { FaskesRouteParams } from "./get";

/**
 * DELETE /api/v1/faskes/[id]
 * Menghapus faskes (khusus Admin Regulator).
 * Mengembalikan HTTP 409 Conflict jika faskes masih memiliki relasi dokter, staf, antrean, atau RME (`onDelete: Restrict`).
 */
export async function handleDeleteFaskes(request: NextRequest, context: FaskesRouteParams) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `DELETE ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Faskes", instance);
  if (!validId.ok) return validId.response;

  try {
    const existing = await prisma.faskes.findUnique({
      where: { id: validId.id },
      include: {
        _count: {
          select: {
            doctors: true,
            staffMembers: true,
            appointments: true,
            medicalRecords: true,
          },
        },
      },
    });

    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Faskes dengan ID '${validId.id}' tidak ditemukan di basis data.`,
        instance,
      });
    }

    const totalRelations =
      existing._count.doctors +
      existing._count.staffMembers +
      existing._count.appointments +
      existing._count.medicalRecords;

    if (totalRelations > 0) {
      return problemResponse({
        slug: "conflict",
        title: "Relational Conflict",
        status: 409,
        detail: `Faskes '${existing.nama}' tidak dapat dihapus karena masih memiliki data relasi aktif (${existing._count.doctors} dokter, ${existing._count.staffMembers} staf, ${existing._count.appointments} antrean, ${existing._count.medicalRecords} rekam medis). Gunakan PATCH /api/v1/faskes/${validId.id}/quarantine untuk isolasi.`,
        instance,
      });
    }

    await prisma.faskes.delete({ where: { id: validId.id } });
    try {
      revalidateTag("faskes", "max");
    } catch {
      // Diabaikan secara aman saat dipanggil di luar request context Next.js (mis. Vitest)
    }
    safeRevalidate("/admin/faskes");

    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Faskes");
  }
}
