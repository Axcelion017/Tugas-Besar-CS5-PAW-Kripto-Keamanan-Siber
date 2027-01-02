"use server";

import bcrypt from "bcryptjs";
import { isAPIError } from "better-auth/api";
import { cookies, headers } from "next/headers";
import { AccountStatus, AuditAction, AuditSeverity } from "@prisma/client";
import { auth } from "@/lib/auth";
import { UserSession, normalizeRole } from "@/lib/auth/types";
import { isDemoLoginEnabled } from "@/lib/auth/demoConfig";
import {
  buildUserSessionById,
  resolveBetterAuthSession,
} from "@/lib/auth/better-auth-session";
import { LoginSchema } from "@/lib/validations/auth";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import {
  checkRateLimit,
  resetRateLimit,
  DUMMY_BCRYPT_HASH,
  UNIFORM_LOGIN_ERROR,
} from "@/lib/auth/rateLimit";
import { prisma } from "@/lib/db/prisma";
import { DEMO_USERS } from "@/prisma/fixtures/demo-users";

export interface ServerAuthResponse {
  success: boolean;
  message?: string;
  session?: UserSession;
  targetRole?: string;
}

export async function loginServerAction(
  identifier: string,
  password: string
): Promise<ServerAuthResponse> {
  const validation = LoginSchema.safeParse({ identifier, password });
  if (!validation.success) {
    return {
      success: false,
      message: validation.error.issues[0]?.message || "Format masukan tidak valid.",
    };
  }

  const cleanId = identifier.trim().toLowerCase();
  const rateLimitKey = `login:action:${cleanId}`;
  const rateCheck = checkRateLimit(rateLimitKey, { maxAttempts: 10, windowMs: 60_000 });
  if (!rateCheck.allowed) {
    await recordSecurityAuditBestEffort({
      actorId: null,
      actorName: cleanId.slice(0, 40),
      actorRole: "pasien",
      action: AuditAction.IDOR_BLOCKED,
      targetResource: "/login",
      severity: AuditSeverity.WARN,
      detail: `Rate Limit Login dipicu untuk identifier '${cleanId.slice(0, 40)}'. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
    });
    return {
      success: false,
      message: `Terlalu banyak percobaan masuk. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
    };
  }

  try {
    const dbUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: cleanId },
          { email: cleanId },
          { patient: { nik: cleanId } },
          { doctor: { strNumber: cleanId } },
        ],
      },
      select: { id: true, email: true, status: true },
    });

    if (!dbUser) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return { success: false, message: UNIFORM_LOGIN_ERROR };
    }

    if (dbUser.status === AccountStatus.SUSPENDED || dbUser.status === AccountStatus.REJECTED) {
      return {
        success: false,
        message: "Akun Anda dinonaktifkan atau permohonan verifikasi ditolak oleh Admin Kemenkes.",
      };
    }

    try {
      await auth.api.signInEmail({
        body: { email: dbUser.email, password },
        headers: await headers(),
      });
    } catch (err) {
      if (isAPIError(err)) {
        return { success: false, message: UNIFORM_LOGIN_ERROR };
      }
      throw err;
    }

    resetRateLimit(rateLimitKey);

    const built = await buildUserSessionById(dbUser.id);
    if (!built) {
      return { success: false, message: UNIFORM_LOGIN_ERROR };
    }

    const targetRole = normalizeRole(built.session.role);
    await recordSecurityAuditBestEffort({
      actorId: built.session.id,
      actorName: built.session.name,
      actorRole: targetRole,
      action: AuditAction.LOGIN,
      targetResource: "/login",
      severity: AuditSeverity.INFO,
      detail: `Autentikasi Better Auth berhasil untuk ${built.session.name} (${targetRole}).`,
    });

    try {
      const cookieStore = await cookies();
      cookieStore.delete("resilio_user_role");
    } catch {
      // Diabaikan di luar request context
    }

    return { success: true, session: built.session, targetRole };
  } catch (dbErr) {
    console.error("[Auth] Better Auth Login error:", dbErr);
    return {
      success: false,
      message: "Layanan autentikasi basis data sedang tidak tersedia. Coba beberapa saat lagi.",
    };
  }
}

export async function logoutServerAction(): Promise<{ success: boolean }> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // Tetap bersihkan cookie lokal walau sesi sudah kedaluwarsa
  }

  try {
    const cookieStore = await cookies();
    cookieStore.delete("better-auth.session_token");
    cookieStore.delete("resilio_user_role");
  } catch {
    // Diabaikan di luar request context
  }

  return { success: true };
}

export async function getServerSessionData(): Promise<UserSession | null> {
  const resolved = await resolveBetterAuthSession();
  return resolved?.session ?? null;
}

/**
 * Akses cepat demo terisolasi di sisi server (dikendalikan NEXT_PUBLIC_ENABLE_DEMO_LOGIN).
 * Menerbitkan sesi Better Auth asli melalui fixture server-only tanpa password di bundel klien.
 */
export async function demoLoginByRoleServerAction(
  requestedRole: "nakes" | "staf" | "pasien" | "admin"
): Promise<ServerAuthResponse> {
  if (!isDemoLoginEnabled()) {
    await recordSecurityAuditBestEffort({
      actorId: null,
      actorName: `demo-blocked:${requestedRole}`,
      actorRole: "pasien",
      action: AuditAction.IDOR_BLOCKED,
      targetResource: "/login#demo",
      severity: AuditSeverity.WARN,
      detail: `Percobaan pemanggilan demoLoginByRoleServerAction('${requestedRole}') ditolak karena mode demo dinonaktifkan (NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false).`,
    });
    return {
      success: false,
      message: "Akses cepat mode demo dinonaktifkan pada lingkungan ini.",
    };
  }

  const demoAccount = DEMO_USERS[requestedRole];
  if (!demoAccount) {
    return { success: false, message: "Peran demo tidak valid." };
  }

  try {
    await auth.api.signInEmail({
      body: { email: demoAccount.email, password: demoAccount.password },
      headers: await headers(),
    });

    const built = await buildUserSessionById(demoAccount.id);
    if (!built) {
      return { success: false, message: "Akun demo tidak ditemukan atau sedang nonaktif." };
    }

    const targetRole = normalizeRole(built.session.role);
    return { success: true, session: built.session, targetRole };
  } catch (dbErr) {
    console.error("[Auth] Demo Login Error:", dbErr);
    return {
      success: false,
      message: "Layanan basis data demo sedang tidak tersedia.",
    };
  }
}
