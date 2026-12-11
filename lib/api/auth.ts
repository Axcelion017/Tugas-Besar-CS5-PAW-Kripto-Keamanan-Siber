import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { UserSession } from "@/lib/auth/types";
import { resolveBetterAuthSession } from "@/lib/auth/better-auth-session";
import {
  NormalizedRole,
  getAuthenticatedSession,
  recordSecurityAuditBestEffort,
} from "@/features/auth/guard";
import { ProblemDetails, problemResponse } from "@/lib/api/problem";

export type ApiAuthResult =
  | {
      ok: true;
      session: UserSession;
      role: NormalizedRole;
      token: string;
    }
  | {
      ok: false;
      response: NextResponse<ProblemDetails>;
    };

/**
 * Guard autentikasi & RBAC terpusat khusus Route Handler `/api/v1/*`.
 * Memverifikasi cookie HTTP-Only `better-auth.session_token` melalui Better Auth
 * terhadap tabel PostgreSQL `sessions`, dan mengembalikan respons RFC 9457 jika gagal.
 */
export async function requireApiSession(
  request: NextRequest,
  allowedRoles?: NormalizedRole[],
  resourceLabel?: string
): Promise<ApiAuthResult> {
  const instance = request.nextUrl.pathname;
  const label = resourceLabel || instance;

  const hasRequestCookie = Boolean(request.headers.get("cookie"));
  const resolved = hasRequestCookie
    ? await resolveBetterAuthSession(request.headers)
    : await getAuthenticatedSession();

  if (!resolved) {
    return {
      ok: false,
      response: problemResponse({
        slug: "unauthorized",
        title: "Unauthorized",
        status: 401,
        detail: "Sesi tidak ditemukan, tidak sah, atau telah kedaluwarsa. Silakan autentikasi ulang.",
        instance,
      }),
    };
  }

  const { session, role, token } = resolved;

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = request.headers.get("user-agent") || "JagaMedis API v1 Client";

    await recordSecurityAuditBestEffort({
      actorId: session.id,
      actorName: session.name,
      actorRole: role,
      action: AuditAction.IDOR_BLOCKED,
      targetResource: label,
      severity: AuditSeverity.CRITICAL,
      ipAddress,
      userAgent,
      detail: `RBAC API Guard: Pengguna ${session.name} (${role}) mencoba mengakses ${label} yang hanya diizinkan untuk peran [${allowedRoles.join(", ")}].`,
    });

    return {
      ok: false,
      response: problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Peran akun Anda tidak memiliki wewenang untuk mengakses resource atau aksi ini.",
        instance,
      }),
    };
  }

  return {
    ok: true,
    session,
    role,
    token,
  };
}

export function extractRequestMeta(request: NextRequest) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "127.0.0.1",
    userAgent: request.headers.get("user-agent") || "JagaMedis API v1 Client",
  };
}
