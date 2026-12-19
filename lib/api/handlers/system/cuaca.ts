import "server-only";
import { NextRequest } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problemResponse } from "@/lib/api/problem";

/**
 * GET /api/v1/cuaca
 * Proxy aman di sisi server menuju layanan prakiraan cuaca eksternal (Open-Meteo).
 * Mengembalikan 200 dengan Cache-Control: no-store, atau 503 Problem Details bila layanan gagal.
 */
export async function handleGetCuaca(request: NextRequest) {
  const cuaca = await ambilCuaca();
  if (!cuaca) {
    return problemResponse({
      slug: "service-unavailable",
      title: "Service Unavailable",
      status: 503,
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: request.nextUrl.pathname,
    });
  }

  return Response.json(cuaca, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
