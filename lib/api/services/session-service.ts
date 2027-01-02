import "server-only";
import bcrypt from "bcryptjs";
import { isAPIError } from "better-auth/api";
import { AccountStatus, AuditAction, AuditSeverity } from "@prisma/client";
import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { normalizeRole, type UserSession } from "@/lib/auth/types";
import {
  buildUserSessionById,
  extractSetCookieHeaders,
  resolveBetterAuthSession,
} from "@/lib/auth/better-auth-session";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { prisma } from "@/lib/db/prisma";
import {
  checkRateLimit,
  resetRateLimit,
  DUMMY_BCRYPT_HASH,
  UNIFORM_LOGIN_ERROR,
} from "@/lib/auth/rateLimit";

export type AuthenticateSessionOutcome =
  | {
      ok: true;
      session: UserSession;
      setCookies: string[];
      targetRole: string;
      maxAge: number;
    }
  | {
      ok: false;
      status: 401 | 403 | 429;
      slug: "unauthorized" | "forbidden" | "rate-limited";
      title: string;
      message: string;
      retryAfterSeconds?: number;
    };

export async function authenticateAndCreateSession(
  request: NextRequest,
  identifier: string,
  password: string
): Promise<AuthenticateSessionOutcome> {
  const cleanId = identifier.trim().toLowerCase();
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const ipIdRateKey = `login:api:${clientIp}:${cleanId}`;
  const accountRateKey = `login:api:account:${cleanId}`;
  const ipIdCheck = checkRateLimit(ipIdRateKey, { maxAttempts: 10, windowMs: 60_000 });
  const accountCheck = checkRateLimit(accountRateKey, { maxAttempts: 10, windowMs: 60_000 });

  if (!ipIdCheck.allowed || !accountCheck.allowed) {
    const retryAfterSeconds = Math.max(
      ipIdCheck.retryAfterSeconds,
      accountCheck.retryAfterSeconds
    );
    return {
      ok: false,
      status: 429,
      slug: "rate-limited",
      title: "Too Many Requests",
      message: `Terlalu banyak percobaan masuk. Coba lagi dalam ${retryAfterSeconds} detik.`,
      retryAfterSeconds,
    };
  }

  const dbUser = await prisma.user.findFirst({
    where: {
      OR: [
        { username: cleanId },
        { email: cleanId },
        { patient: { nik: cleanId } },
        { doctor: { strNumber: cleanId } },
      ],
    },
    select: {
      id: true,
      email: true,
      status: true,
    },
  });

  if (!dbUser) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    return {
      ok: false,
      status: 401,
      slug: "unauthorized",
      title: "Unauthorized",
      message: UNIFORM_LOGIN_ERROR,
    };
  }

  if (dbUser.status === AccountStatus.SUSPENDED || dbUser.status === AccountStatus.REJECTED) {
    return {
      ok: false,
      status: 403,
      slug: "forbidden",
      title: "Forbidden",
      message: "Akun Anda dinonaktifkan atau permohonan verifikasi ditolak oleh Admin Kemenkes.",
    };
  }

  let setCookies: string[] = [];
  try {
    const signInRes = await auth.api.signInEmail({
      body: {
        email: dbUser.email,
        password,
      },
      headers: request.headers,
      asResponse: true,
    });

    if (!signInRes.ok) {
      return {
        ok: false,
        status: 401,
        slug: "unauthorized",
        title: "Unauthorized",
        message: UNIFORM_LOGIN_ERROR,
      };
    }

    setCookies = extractSetCookieHeaders(signInRes.headers);
  } catch (error) {
    if (isAPIError(error)) {
      return {
        ok: false,
        status: 401,
        slug: "unauthorized",
        title: "Unauthorized",
        message: UNIFORM_LOGIN_ERROR,
      };
    }
    throw error;
  }

  resetRateLimit(ipIdRateKey);
  resetRateLimit(accountRateKey);

  const built = await buildUserSessionById(dbUser.id);
  if (!built) {
    return {
      ok: false,
      status: 403,
      slug: "forbidden",
      title: "Forbidden",
      message: "Akun tidak aktif atau tidak ditemukan.",
    };
  }

  await recordSecurityAuditBestEffort({
    actorId: built.session.id,
    actorName: built.session.name,
    actorRole: built.role,
    action: AuditAction.LOGIN,
    targetResource: request.nextUrl.pathname,
    severity: AuditSeverity.INFO,
    ipAddress: clientIp,
    userAgent: request.headers.get("user-agent") || "JagaMedis API Client",
    detail: `Autentikasi Better Auth berhasil untuk ${built.session.name} (${built.role}).`,
  });

  return {
    ok: true,
    session: built.session,
    setCookies,
    targetRole: normalizeRole(built.session.role),
    maxAge: 14400,
  };
}

export async function inspectSessionFromRequest(request: NextRequest) {
  const resolved = await resolveBetterAuthSession(request.headers);
  if (!resolved) return null;
  return {
    authenticated: true as const,
    sessionTokenPreview: `${resolved.token.slice(0, 8)}...`,
    role: resolved.role,
    name: resolved.session.name,
    session: resolved.session,
  };
}

export async function revokeSessionFromRequest(request: NextRequest): Promise<string[]> {
  try {
    const signOutRes = await auth.api.signOut({
      headers: request.headers,
      asResponse: true,
    });
    return extractSetCookieHeaders(signOutRes.headers);
  } catch {
    return [];
  }
}
