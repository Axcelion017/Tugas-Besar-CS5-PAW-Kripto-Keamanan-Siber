import "server-only";
import { NextRequest } from "next/server";
import { ambilSesi } from "@/lib/dal";
import { hapusItemMilik } from "@/lib/layanan/item";
import {
  noContentResponse,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { ItemRouteParams } from "./shared";

/**
 * DELETE /api/v1/items/[id]
 * Menghapus item faskes milik akun aktif atau oleh ADMIN (Anti-IDOR).
 */
export async function handleDeleteItem(request: NextRequest, context: ItemRouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk menghapus item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Item", instance);
  if (!validId.ok) return validId.response;

  try {
    const hasil = await hapusItemMilik(pengguna, validId.id);
    if (hasil.count === 0) {
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    safeRevalidate("/dasbor");
    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}
