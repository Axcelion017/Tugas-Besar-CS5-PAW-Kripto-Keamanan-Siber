import "server-only";

import { headers } from "next/headers";
import { AccountStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import {
  normalizeRole,
  type NormalizedUserRole,
  type UserSession,
} from "@/lib/auth/types";

export interface ResolvedBetterAuthSession {
  session: UserSession;
  role: NormalizedUserRole;
  token: string;
  email: string;
}

export async function buildUserSessionById(
  userId: string
): Promise<{ session: UserSession; role: NormalizedUserRole; email: string } | null> {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      patient: true,
      doctor: { include: { faskes: { select: { nama: true } } } },
      staffMember: { include: { faskes: { select: { nama: true } } } },
    },
  });

  if (
    !dbUser ||
    dbUser.status === AccountStatus.SUSPENDED ||
    dbUser.status === AccountStatus.REJECTED
  ) {
    return null;
  }

  const normalized = normalizeRole(dbUser.role);
  const displayName =
    dbUser.doctor?.name ||
    dbUser.patient?.name ||
    dbUser.staffMember?.name ||
    dbUser.name ||
    dbUser.username ||
    dbUser.email;

  const session: UserSession = {
    id: dbUser.id,
    name: displayName,
    username: dbUser.username || dbUser.email,
    role: normalized,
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

  return { session, role: normalized, email: dbUser.email };
}

export async function resolveBetterAuthSession(
  requestHeaders?: Headers
): Promise<ResolvedBetterAuthSession | null> {
  try {
    const hdrs = requestHeaders ?? (await headers());
    const baSession = await auth.api.getSession({ headers: hdrs });

    if (!baSession?.user?.id || !baSession?.session?.token) {
      return null;
    }

    const built = await buildUserSessionById(baSession.user.id);
    if (!built) {
      return null;
    }

    return {
      session: built.session,
      role: built.role,
      token: baSession.session.token,
      email: built.email,
    };
  } catch {
    return null;
  }
}

export function extractSetCookieHeaders(sourceHeaders: Headers): string[] {
  if (typeof sourceHeaders.getSetCookie === "function") {
    return sourceHeaders.getSetCookie();
  }
  const single = sourceHeaders.get("set-cookie");
  return single ? [single] : [];
}

export function applySetCookieHeaders(targetHeaders: Headers, cookiesList: string[]): void {
  for (const cookie of cookiesList) {
    targetHeaders.append("set-cookie", cookie);
  }
}
