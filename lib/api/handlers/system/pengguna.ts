import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { jsonOk, problemResponse } from "@/lib/api/problem";

/**
 * GET /api/v1/pengguna
 * Daftar akun pengguna Better Auth (khusus peran ADMIN).
 */
export async function handleListPengguna(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk melihat daftar pengguna.",
      instance,
    });
  }

  if (!boleh(pengguna, "pengguna:lihat")) {
    return problemResponse({
      slug: "forbidden",
      title: "Forbidden",
      status: 403,
      detail: "Hanya ADMIN yang berhak melihat daftar pengguna.",
      instance,
    });
  }

  const daftarPengguna = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return jsonOk(daftarPengguna, 200, {
    "Cache-Control": "no-store",
  });
}
