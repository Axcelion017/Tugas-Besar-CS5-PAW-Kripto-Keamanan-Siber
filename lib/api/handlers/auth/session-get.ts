import "server-only";
import { NextRequest } from "next/server";
import { jsonOk, problemResponse } from "@/lib/api/problem";
import { inspectSessionFromRequest } from "@/lib/api/services/session-service";

/**
 * GET /api/v1/auth/session
 * Memverifikasi cookie sesi aktif Better Auth terhadap tabel `sessions` PostgreSQL.
 */
export async function handleGetAuthSession(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const info = await inspectSessionFromRequest(request);

  if (!info) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Token sesi tidak ditemukan, tidak valid, atau telah kedaluwarsa.",
      instance,
    });
  }

  return jsonOk(info);
}
