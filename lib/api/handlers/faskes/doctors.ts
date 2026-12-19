import "server-only";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  jsonPaginatedOk,
  parseQueryParams,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { FaskesDoctorsQuerySchema, FaskesIdSchema } from "@/lib/validations/api-v1";
import type { FaskesRouteParams } from "./get";

/**
 * GET /api/v1/faskes/[id]/doctors
 * Daftar dokter praktik pada faskes `[id]` dengan filter spesialisasi, status aktif, pencarian, & pagination.
 */
export async function handleListFaskesDoctors(
  request: NextRequest,
  context: FaskesRouteParams
) {
  const instance = request.nextUrl.pathname;
  const validId = await readPathId(context, "Faskes", instance, FaskesIdSchema);
  if (!validId.ok) return validId.response;

  const query = parseQueryParams(request, FaskesDoctorsQuerySchema, 400);
  if (!query.ok) return query.response;

  try {
    const faskes = await prisma.faskes.findUnique({
      where: { id: validId.id },
      select: { id: true, nama: true },
    });

    if (!faskes) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Faskes dengan ID '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    const { page, limit, specialty, isActive, q } = query.data;
    const where: Prisma.DoctorWhereInput = { faskesId: validId.id };

    if (specialty) where.specialty = { contains: specialty, mode: "insensitive" };
    if (isActive !== undefined) where.isActive = isActive;
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { specialty: { contains: q, mode: "insensitive" } },
        { strNumber: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, doctors] = await prisma.$transaction(async (tx) => {
      const count = await tx.doctor.count({ where });
      const rows = await tx.doctor.findMany({
        where,
        select: {
          id: true,
          faskesId: true,
          name: true,
          strNumber: true,
          sipNumber: true,
          specialty: true,
          kuotaHarian: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      });
      return [count, rows] as const;
    });

    return jsonPaginatedOk(
      doctors.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Daftar Dokter Faskes");
  }
}
