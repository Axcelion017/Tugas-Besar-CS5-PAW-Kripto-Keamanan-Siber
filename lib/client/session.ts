// Browser-only client session cache helpers (presentation layer — TB-2 untrusted).
// Otoritas sesi mutlak tetap berada pada cookie HTTP-Only `better-auth.session_token`
// yang diverifikasi oleh Better Auth terhadap tabel PostgreSQL `sessions` di sisi server.

import type { UserSession } from "@/lib/auth/types";

const CLIENT_SESSION_STORAGE_KEY = "resilio_session";

export function saveSession(session: UserSession): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(CLIENT_SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

export function getUserSession(): UserSession | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(CLIENT_SESSION_STORAGE_KEY);
  if (!stored) return null;

  try {
    const parsed = JSON.parse(stored) as UserSession;
    if (parsed && parsed.id && parsed.role) {
      return parsed;
    }
  } catch {
    localStorage.removeItem(CLIENT_SESSION_STORAGE_KEY);
  }

  return null;
}

export type ServerSessionSyncResult =
  | { status: "ok"; session: UserSession }
  | { status: "unauthenticated" }
  | { status: "offline" };

/**
 * Memverifikasi dan memulihkan sesi klien dari cookie HTTP-Only `better-auth.session_token`
 * melalui endpoint REST API v1 `/api/v1/auth/session`.
 */
export async function syncSessionFromServer(): Promise<ServerSessionSyncResult> {
  if (typeof window === "undefined") return { status: "unauthenticated" };

  try {
    const res = await fetch("/api/v1/auth/session", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      logoutUser();
      return { status: "unauthenticated" };
    }

    if (!res.ok) {
      return { status: "offline" };
    }

    const body = (await res.json()) as {
      data?: { authenticated?: boolean; session?: UserSession };
      authenticated?: boolean;
      session?: UserSession;
    };

    const sessionPayload = body.data?.session ?? body.session;
    const isAuthenticated = body.data?.authenticated ?? body.authenticated;

    if (isAuthenticated && sessionPayload) {
      saveSession(sessionPayload);
      return { status: "ok", session: sessionPayload };
    }

    logoutUser();
    return { status: "unauthenticated" };
  } catch {
    return { status: "offline" };
  }
}

/**
 * Menghapus cache sesi lokal beserta materi kunci sementara di browser saat logout.
 * Cookie sesi HTTP-Only dibersihkan melalui Server Action atau DELETE /api/v1/auth/session.
 */
export function logoutUser(): void {
  if (typeof window !== "undefined") {
    try {
      // Timpa dulu sebelum hapus untuk higienitas memori/storage klien
      localStorage.setItem(CLIENT_SESSION_STORAGE_KEY, "{}");
      localStorage.removeItem(CLIENT_SESSION_STORAGE_KEY);
    } catch {
      // Abaikan bila storage sedang diblokir browser
    }
    document.cookie = "resilio_user_role=; path=/; max-age=0";
    document.cookie = "resilio_session_active=; path=/; max-age=0";
  }
}

export const getSession = getUserSession;
export const clearSession = logoutUser;
export const logout = logoutUser;
