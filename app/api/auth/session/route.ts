import { NextRequest, NextResponse } from "next/server";
import { LoginSchema } from "@/lib/validations/auth";
import {
  authenticateAndCreateSession,
  inspectSessionToken,
  revokeSessionToken,
} from "@/lib/api/services/session-service";

/**
 * Alias kompatibilitas `/api/auth/session` (mendelegasikan penuh ke `session-service.ts`).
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
  } catch (err) {
    console.error("[API /api/auth/session POST] Error:", err);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal server." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get("resilio_session_token")?.value;

  if (!token) {
    return NextResponse.json(
      { authenticated: false, message: "Tidak ada cookie sesi aktif." },
      { status: 401 }
    );
  }

  const info = await inspectSessionToken(token);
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
  const token = request.cookies.get("resilio_session_token")?.value;
  await revokeSessionToken(token);

  const response = NextResponse.json({
    success: true,
    message: "Sesi berhasil dihapus.",
  });

  response.cookies.delete("resilio_session_token");
  response.cookies.delete("resilio_user_role");
  return response;
}
