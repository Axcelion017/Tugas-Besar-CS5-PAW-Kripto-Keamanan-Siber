import "server-only";
import { NextRequest } from "next/server";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { LoginSchema } from "@/lib/validations/auth";
import {
  authenticateAndCreateSession,
  inspectSessionToken,
  revokeSessionToken,
} from "@/lib/api/services/session-service";

/**
 * POST /api/v1/auth/session
 * Autentikasi kredensial Bcrypt dengan anti-enumeration (CWE-204), rate limiting (429 + Retry-After),
 * cookie sesi HTTP-Only persisten PostgreSQL, dan respons galat standar RFC 9457.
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

    response.cookies.set({
      name: "resilio_session_token",
      value: result.sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: result.maxAge,
      path: "/",
    });

    return response;
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Sesi Autentikasi");
  }
}

/**
 * GET /api/v1/auth/session
 * Memverifikasi cookie sesi aktif terhadap tabel `sessions` PostgreSQL.
 */
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const token = request.cookies.get("resilio_session_token")?.value;

  if (!token) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Tidak ada cookie sesi aktif. Silakan masuk terlebih dahulu.",
      instance,
    });
  }

  const info = await inspectSessionToken(token);
  if (!info) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Token sesi tidak valid atau telah kedaluwarsa.",
      instance,
    });
  }

  return jsonOk(info);
}

/**
 * DELETE /api/v1/auth/session
 * Mencabut sesi aktif di PostgreSQL (`isRevoked = true`) dan menghapus cookie sesi HTTP-Only.
 */
export async function DELETE(request: NextRequest) {
  const token = request.cookies.get("resilio_session_token")?.value;
  await revokeSessionToken(token);

  const response = jsonOk({
    loggedOut: true,
    message: "Sesi berhasil dicabut dan dibersihkan.",
  });

  response.cookies.delete("resilio_session_token");
  response.cookies.delete("resilio_user_role");
  return response;
}
