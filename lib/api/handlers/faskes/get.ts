import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";

export type FaskesRouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/faskes/[id]
 * Mengambil detail faskes beserta daftar dokter praktik dan kuota harian (UR-P03).
 */
export async function handleGetFaskes(request: NextRequest, context: FaskesRouteParams) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Faskes", instance);
  if (!validId.ok) return validId.response;

  try {
    const faskes = await prisma.faskes.findUnique({
      where: { id: validId.id },
      include: {
        doctors: {
          select: {
            id: true,
            name: true,
            specialty: true,
            kuotaHarian: true,
            strNumber: true,
            sipNumber: true,
            isActive: true,
          },
        },
      },
    });

    if (!faskes) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Faskes dengan ID '${validId.id}' tidak ditemukan di direktori nasional JagaMedis.`,
        instance,
      });
    }

    return jsonOk({
      ...faskes,
      createdAt: faskes.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Faskes");
  }
}
