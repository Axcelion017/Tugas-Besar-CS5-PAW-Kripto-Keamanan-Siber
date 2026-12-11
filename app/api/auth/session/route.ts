import { NextRequest, NextResponse } from "next/server";
import { applySetCookieHeaders } from "@/lib/auth/better-auth-session";
import { LoginSchema } from "@/lib/validations/auth";
import {
  authenticateAndCreateSession,
  inspectSessionFromRequest,
  revokeSessionFromRequest,
} from "@/lib/api/services/session-service";

/**
 * Alias kompatibilitas `/api/auth/session` (mendelegasikan penuh ke `session-service.ts` Better Auth).
 * Endpoint kanonikal RFC 9457 tersedia di `/api/v1/auth/session`.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = LoginSchema.safeParse({
      identifier: body?.identifier,
      password: body?.password,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: validation.error.issues[0]?.message || "Format kredensial tidak valid.",
        },
        { status: 400 }
      );
    }

    const result = await authenticateAndCreateSession(
      request,
      validation.data.identifier,
      validation.data.password
    );

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        {
          status: result.status,
          ...(result.retryAfterSeconds
            ? { headers: { "Retry-After": String(result.retryAfterSeconds) } }
            : {}),
        }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Sesi berhasil diterbitkan.",
      session: result.session,
      targetRole: result.targetRole,
    });

    applySetCookieHeaders(response.headers, result.setCookies);
    return response;
  } catch (err) {
    console.error("[API /api/auth/session POST] Error:", err);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal server." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const info = await inspectSessionFromRequest(request);
  if (!info) {
    return NextResponse.json(
      {
        authenticated: false,
        message: "Token sesi tidak valid atau telah kedaluwarsa (Cookie Palsu / Stale Session).",
      },
      { status: 401 }
    );
  }

  return NextResponse.json(info);
}

export async function DELETE(request: NextRequest) {
  const setCookies = await revokeSessionFromRequest(request);

  const response = NextResponse.json({
    success: true,
    message: "Sesi berhasil dihapus.",
  });

  applySetCookieHeaders(response.headers, setCookies);
  response.cookies.delete("better-auth.session_token");
  response.cookies.delete("resilio_user_role");
  return response;
}
