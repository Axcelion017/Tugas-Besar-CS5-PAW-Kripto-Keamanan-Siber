import "server-only";
import { NextRequest } from "next/server";
import { FaskesStatus, FaskesType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  jsonPaginatedOk,
  parseQueryParams,
  prismaErrorToProblem,
} from "@/lib/api/problem";
import { FaskesQuerySchema } from "@/lib/validations/api-v1";

/**
 * GET /api/v1/faskes
 * Daftar fasilitas kesehatan dengan validasi query Zod, filter sesuai model `Faskes`
 * (`?kota=&poli=&gejala=&tipe=&status=&q=`), serta pagination (`?page=&limit=`) dan meta total via transaksi.
 */
export async function handleListFaskes(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const parsedQuery = parseQueryParams(request, FaskesQuerySchema, 400);
  if (!parsedQuery.ok) return parsedQuery.response;

  const { page, limit, kota, poli, gejala, tipe, status, q } = parsedQuery.data;

  const where: Prisma.FaskesWhereInput = {};
  if (kota) {
    where.kota = { contains: kota, mode: "insensitive" };
  }
  if (poli) {
    where.spesialisasiList = { has: poli };
  }
  if (gejala) {
    where.kategoriPenyakit = { has: gejala };
  }
  if (tipe) {
    where.tipe = tipe as FaskesType;
  }
  if (status) {
    where.status = status as FaskesStatus;
  }
  if (q) {
    where.OR = [
      { nama: { contains: q, mode: "insensitive" } },
      { kodeFaskes: { contains: q, mode: "insensitive" } },
      { alamat: { contains: q, mode: "insensitive" } },
      { kota: { contains: q, mode: "insensitive" } },
    ];
  }

  const skip = (page - 1) * limit;

  try {
    const { faskesList, total } = await prisma.$transaction(async (tx) => {
      const items = await tx.faskes.findMany({
        where,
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
        orderBy: { nama: "asc" },
        skip,
        take: limit,
      });
      const count = await tx.faskes.count({ where });
      return { faskesList: items, total: count };
    });

    return jsonPaginatedOk(
      faskesList.map((f) => ({
        ...f,
        createdAt: f.createdAt.toISOString(),
      })),
      {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Daftar Faskes");
  }
}
