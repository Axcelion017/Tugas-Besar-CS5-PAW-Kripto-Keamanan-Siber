import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanItem } from "@/lib/otorisasi";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import type { ItemRouteParams } from "./shared";

/**
 * GET /api/v1/items/[id]
 * Mengambil detail item faskes dengan cakupan kepemilikan Anti-IDOR (`cakupanItem`).
 */
export async function handleGetItem(request: NextRequest, context: ItemRouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk mengakses item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Item", instance);
  if (!validId.ok) return validId.response;

  try {
    const item = await prisma.faskes.findFirst({
      where: {
        id: validId.id,
        ...cakupanItem(pengguna),
      },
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

    if (!item) {
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    return jsonOk({
      ...item,
      createdAt: item.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}
