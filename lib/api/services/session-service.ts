import "server-only";
import bcrypt from "bcryptjs";
import { AccountStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { normalizeRole, type UserSession } from "@/lib/auth/types";
import { prisma } from "@/lib/db/prisma";
import {
  registerSessionAsync,
  revokeSessionAsync,
  getSessionFromStoreAsync,
} from "@/lib/auth/sessionStore";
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
      sessionToken: string;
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
  const rateLimitKey = `login:api:${clientIp}:${cleanId}`;
  const rateCheck = checkRateLimit(rateLimitKey, { maxAttempts: 10, windowMs: 60_000 });

  if (!rateCheck.allowed) {
    return {
      ok: false,
      status: 429,
      slug: "rate-limited",
      title: "Too Many Requests",
      message: `Terlalu banyak percobaan masuk. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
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
    include: {
      patient: true,
      doctor: { include: { faskes: { select: { nama: true } } } },
      staffMember: { include: { faskes: { select: { nama: true } } } },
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

  const isBcryptHash =
    dbUser.passwordHash.startsWith("$2a$") || dbUser.passwordHash.startsWith("$2b$");
  const isPasswordMatch = isBcryptHash
    ? await bcrypt.compare(password, dbUser.passwordHash)
    : false;

  if (!isPasswordMatch) {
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

  resetRateLimit(rateLimitKey);

  const roleStr = dbUser.role.toString();
  const role: UserSession["role"] =
    roleStr === "nakes"
      ? "nakes"
      : roleStr === "pasien"
      ? "pasien"
      : (roleStr as "admin" | "staf");

  const displayName =
    dbUser.doctor?.name ||
    dbUser.patient?.name ||
    dbUser.staffMember?.name ||
    dbUser.username;

  const session: UserSession = {
    id: dbUser.id,
    name: displayName,
    username: dbUser.username,
    role,
    nik: dbUser.patient?.nik,
    strNumber: dbUser.doctor?.strNumber,
    sipNumber: dbUser.doctor?.sipNumber,
    specialization: dbUser.doctor?.specialty,
    faskesId: dbUser.doctor?.faskesId || dbUser.staffMember?.faskesId,
    faskesName: dbUser.doctor?.faskes?.nama || dbUser.staffMember?.faskes?.nama,
    status: dbUser.status === AccountStatus.VERIFIED ? "VERIFIED" : "PENDING",
    allergies: dbUser.patient?.allergies || [],
    bloodType: dbUser.patient?.bloodType || undefined,
    phone: dbUser.patient?.emergencyContactPhone || undefined,
    encryptionKeyHex: dbUser.patient?.encryptionKeyHex || undefined,
    posisiStaf: dbUser.staffMember?.posisi as UserSession["posisiStaf"],
  };

  const sessionToken = crypto.randomUUID();
  const maxAge = 14400; // 4 Jam
  await registerSessionAsync(sessionToken, session, maxAge);

  return {
    ok: true,
    session,
    sessionToken,
    targetRole: normalizeRole(session.role),
    maxAge,
  };
}

export async function inspectSessionToken(token?: string) {
  if (!token) return null;
  const session = await getSessionFromStoreAsync(token);
  if (!session) return null;
  return {
    authenticated: true as const,
    sessionTokenPreview: `${token.slice(0, 8)}...`,
    role: normalizeRole(session.role),
    name: session.name,
    session,
  };
}

export async function revokeSessionToken(token?: string) {
  if (token) {
    await revokeSessionAsync(token);
  }
}
