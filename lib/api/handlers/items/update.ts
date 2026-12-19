import "server-only";
import { NextRequest } from "next/server";
import { FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/audit-log";
import {
  jsonOk,
  parseJsonObject,
  prismaErrorToProblem,
  problemResponse,
  zodProblemResponse,
} from "@/lib/api/problem";
import { safeRevalidate } from "@/lib/utils/revalidate";
import {
  PatchItemBodySchema,
  PatchItemIdSchema,
  type ItemRouteParams,
} from "./shared";

/**
 * PATCH /api/v1/items/[id]
 * Pembaruan item faskes dengan validasi strictObject Zod + kepemilikan `pemilikId` (Anti-IDOR).
 */
export async function handleUpdateItem(request: NextRequest, context: ItemRouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk memperbarui item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const id = PatchItemIdSchema.safeParse(rawId);
  if (!id.success) {
    return zodProblemResponse(id.error, instance, 422);
  }

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const data = PatchItemBodySchema.safeParse(jsonBody.data);
  if (!data.success) {
    return zodProblemResponse(data.error, instance, 422);
  }

  const cakupan = pengguna.peran === "ADMIN" ? {} : { pemilikId: pengguna.id };
  const payload = data.data;

  try {
    const hasil = await prisma.faskes.updateMany({
      where: {
        id: id.data,
        ...cakupan,
      },
      data: {
        ...(payload.nama !== undefined ? { nama: payload.nama } : {}),
        ...(payload.tipe !== undefined ? { tipe: payload.tipe as FaskesType } : {}),
        ...(payload.alamat !== undefined ? { alamat: payload.alamat } : {}),
        ...(payload.kota !== undefined ? { kota: payload.kota } : {}),
        ...(payload.kontak !== undefined ? { kontak: payload.kontak } : {}),
        ...(payload.spesialisasiList !== undefined
          ? { spesialisasiList: payload.spesialisasiList }
          : {}),
        ...(payload.kategoriPenyakit !== undefined
          ? { kategoriPenyakit: payload.kategoriPenyakit }
          : {}),
      },
    });

    if (hasil.count === 0) {
      catatKejadian("akses_ditolak", {
        userId: pengguna.id,
        itemId: id.data,
        rute: "PATCH /api/v1/items/[id]",
      });
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    const item = await prisma.faskes.findUnique({
      where: { id: id.data },
      select: {
        id: true,
        kodeFaskes: true,
        nama: true,
        tipe: true,
        alamat: true,
        kota: true,
        kontak: true,
        status: true,
        pemilikId: true,
        createdAt: true,
      },
    });

    safeRevalidate("/dasbor");

    return jsonOk({
      ...item,
      createdAt: item?.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}
