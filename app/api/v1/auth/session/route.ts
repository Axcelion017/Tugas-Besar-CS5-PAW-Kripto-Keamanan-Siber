import "server-only";
import { NextRequest } from "next/server";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { applySetCookieHeaders } from "@/lib/auth/better-auth-session";
import { LoginSchema } from "@/lib/validations/auth";
import {
  authenticateAndCreateSession,
  inspectSessionFromRequest,
  revokeSessionFromRequest,
} from "@/lib/api/services/session-service";

/**
 * POST /api/v1/auth/session
 * Autentikasi kredensial Bcrypt terpadu Better Auth dengan anti-enumeration (CWE-204),
 * rate limiting (429 + Retry-After), cookie HTTP-Only `better-auth.session_token`,
 * dan respons galat standar RFC 9457.
 */
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const parsed = await parseJsonBody(request, LoginSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await authenticateAndCreateSession(
      request,
      parsed.data.identifier,
      parsed.data.password
    );

    if (!result.ok) {
      return problemResponse({
        slug: result.slug,
        title: result.title,
        status: result.status,
        detail: result.message,
        instance,
        ...(result.retryAfterSeconds
          ? { headers: { "Retry-After": String(result.retryAfterSeconds) } }
          : {}),
      });
    }

    const response = jsonOk(
      {
        authenticated: true,
        session: result.session,
        targetRole: result.targetRole,
      },
      200
    );

    applySetCookieHeaders(response.headers, result.setCookies);
    return response;
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Sesi Autentikasi");
  }
}

/**
 * GET /api/v1/auth/session
 * Memverifikasi cookie sesi aktif Better Auth terhadap tabel `sessions` PostgreSQL.
 */
export async function GET(request: NextRequest) {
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

/**
 * DELETE /api/v1/auth/session
 * Mencabut sesi aktif Better Auth di PostgreSQL dan membersihkan cookie sesi HTTP-Only.
 */
export async function DELETE(request: NextRequest) {
  const setCookies = await revokeSessionFromRequest(request);

  const response = jsonOk({
    loggedOut: true,
    message: "Sesi berhasil dicabut dan dibersihkan.",
  });

  applySetCookieHeaders(response.headers, setCookies);
  response.cookies.delete("better-auth.session_token");
  response.cookies.delete("resilio_user_role");
  return response;
}
