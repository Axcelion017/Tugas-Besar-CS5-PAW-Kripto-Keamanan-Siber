import "server-only";
import { UserSession } from "@/lib/auth/types";
import { resolveBetterAuthSession } from "@/lib/auth/better-auth-session";
import { prisma } from "@/lib/db/prisma";
import { AuditAction, AuditSeverity, UserRole } from "@prisma/client";
import { emitStructuredSiemEvent } from "@/lib/audit/siem-emitter";

export type NormalizedRole = "pasien" | "nakes" | "staf" | "admin";

export type AuthGuardResult =
  | {
      ok: true;
      session: UserSession;
      role: NormalizedRole;
      token: string;
    }
  | {
      ok: false;
      status: 401 | 403;
      message: string;
    };

function mapNormalizedRoleToPrisma(role: NormalizedRole): UserRole {
  switch (role) {
    case "nakes":
      return UserRole.nakes;
    case "staf":
      return UserRole.staf;
    case "admin":
      return UserRole.admin;
    default:
      return UserRole.pasien;
  }
}

/**
 * Mencatat jejak keamanan ke tabel `security_audit_logs` secara best-effort
 * tanpa menggagalkan respons utama jika terjadi kendala penulisan log.
 */
export async function recordSecurityAuditBestEffort(params: {
  actorId?: string | null;
  actorName: string;
  actorRole: NormalizedRole;
  action: AuditAction;
  targetResource: string;
  severity?: AuditSeverity;
  detail: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  const resolvedSeverity = params.severity ?? AuditSeverity.INFO;
  const resolvedIp = params.ipAddress || "127.0.0.1";
  const resolvedUa = params.userAgent || "JagaMedis Server Guard";

  emitStructuredSiemEvent({
    severity: resolvedSeverity as "INFO" | "WARN" | "CRITICAL",
    action: String(params.action),
    actorId: params.actorId ?? null,
    actorName: params.actorName,
    actorRole: params.actorRole,
    targetResource: params.targetResource,
    ipAddress: resolvedIp,
    userAgent: resolvedUa,
    detail: params.detail,
  });

  try {
    await prisma.securityAuditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: mapNormalizedRoleToPrisma(params.actorRole),
        action: params.action,
        targetResource: params.targetResource,
        ipAddress: resolvedIp,
        userAgent: resolvedUa,
        severity: resolvedSeverity,
        detail: params.detail,
      },
    });
  } catch (err) {
    console.warn("[SecurityAudit] Best-effort write skipped:", err);
  }
}

/**
 * Membaca sesi autentikasi terverifikasi dari cookie HTTP-Only `better-auth.session_token`
 * melalui Better Auth (`auth.api.getSession`) terhadap tabel PostgreSQL `sessions`.
 */
export async function getAuthenticatedSession(): Promise<{
  session: UserSession;
  role: NormalizedRole;
  token: string;
} | null> {
  const resolved = await resolveBetterAuthSession();
  if (!resolved) return null;

  return {
    session: resolved.session,
    role: resolved.role,
    token: resolved.token,
  };
}

/**
 * Guard Otorisasi Server-Side Terpusat (OWASP ASVS V4.1.1 & V4.2.1).
 * Wajib dipanggil pada baris awal setiap Server Action dan Route Handler sensitif.
 */
export async function requireSession(
  allowedRoles?: NormalizedRole[],
  resourceLabel?: string
): Promise<AuthGuardResult> {
  const authResult = await getAuthenticatedSession();

  if (!authResult) {
    return {
      ok: false,
      status: 401,
      message: "401 Unauthorized: Sesi tidak sah atau telah kedaluwarsa. Silakan masuk kembali.",
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(authResult.role)) {
    await recordSecurityAuditBestEffort({
      actorId: authResult.session.id,
      actorName: authResult.session.name,
      actorRole: authResult.role,
      action: AuditAction.IDOR_BLOCKED,
      targetResource: resourceLabel || "server-action",
      severity: AuditSeverity.CRITICAL,
      detail: `RBAC Guard: Pengguna ${authResult.session.name} (${authResult.role}) mencoba mengakses ${resourceLabel || "aksi terproteksi"} yang hanya diizinkan untuk peran [${allowedRoles.join(", ")}].`,
    });

    return {
      ok: false,
      status: 403,
      message: "403 Forbidden: Peran Anda tidak memiliki wewenang untuk melakukan aksi ini.",
    };
  }

  return {
    ok: true,
    session: authResult.session,
    role: authResult.role,
    token: authResult.token,
  };
}
