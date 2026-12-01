"use server";

import { prisma } from "@/lib/db/prisma";
import {
  AccountStatus,
  AuditAction,
  AuditSeverity,
  FaskesStatus,
  Prisma,
  TicketStatus,
  UserRole,
} from "@prisma/client";
import { requireSession } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";

/**
 * Server Action: Ringkasan Eksekutif Dashboard Admin dari PostgreSQL (100% DB)
 */
export async function getAdminDashboardSummaryServerAction() {
  const auth = await requireSession(["admin"], "getAdminDashboardSummary");
  if (!auth.ok) {
    return { success: false, message: auth.message, data: null };
  }

  try {
    const [
      kycPendingCount,
      kydPendingCount,
      idorCount,
      quarantinedFaskesCount,
      recentLogs,
      openTickets,
      faskesList,
    ] = await Promise.all([
      prisma.kycSubmission.count({ where: { status: AccountStatus.PENDING } }),
      prisma.kydSubmission.count({ where: { status: AccountStatus.PENDING } }),
      prisma.securityAuditLog.count({ where: { action: AuditAction.IDOR_BLOCKED } }),
      prisma.faskes.count({ where: { status: FaskesStatus.QUARANTINED } }),
      prisma.securityAuditLog.findMany({
        orderBy: { timestamp: "desc" },
        take: 8,
      }),
      prisma.troubleTicket.findMany({
        where: { status: { not: TicketStatus.RESOLVED } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.faskes.findMany({
        orderBy: { nama: "asc" },
        select: { id: true, nama: true, status: true },
      }),
    ]);

    return {
      success: true,
      data: {
        kycPendingCount,
        kydPendingCount,
        idorCount,
        quarantinedFaskesCount,
        faskesList,
        recentLogs: recentLogs.map((l) => ({
          id: l.id,
          timestamp: l.timestamp.toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          actorId: l.actorId || "-",
          actorName: l.actorName,
          actorRole: l.actorRole.toUpperCase(),
          action: l.action,
          targetResource: l.targetResource,
          ipAddress: l.ipAddress,
          userAgent: l.userAgent,
          severity: l.severity,
          detail: l.detail,
        })),
        openTickets: openTickets.map((t) => ({
          id: t.id,
          pengirimId: t.reporterId || "-",
          pengirimNama: t.reporterName,
          pengirimRole: t.reporterRole.toUpperCase(),
          kategori: t.kategori,
          judul: t.judul,
          deskripsi: t.deskripsi,
          status: t.status,
          createdAt: t.createdAt.toLocaleString("id-ID"),
        })),
      },
    };
  } catch (err) {
    console.warn("Admin Dashboard Summary Error:", err);
    return { success: false, message: "Gagal memuat ringkasan Admin dari PostgreSQL.", data: null };
  }
}

export interface SiemQueryParams {
  page?: number;
  pageSize?: number;
  severity?: "ALL" | "INFO" | "WARN" | "CRITICAL";
  action?: string;
  role?: "ALL" | "pasien" | "nakes" | "staf" | "admin";
  search?: string;
  fromDateTime?: string;
  toDateTime?: string;
}

const VALID_AUDIT_ACTIONS = new Set<string>(Object.values(AuditAction));
const VALID_AUDIT_SEVERITIES = new Set<string>(Object.values(AuditSeverity));
const VALID_USER_ROLES = new Set<string>(Object.values(UserRole));

/**
 * Server Action: Mengambil Log SIEM Forensik langsung dari PostgreSQL
 * dengan filter, pencarian, dan paginasi server-side (maksimal 10 baris per muatan).
 */
export async function getSiemAuditLogsServerAction(params?: SiemQueryParams) {
  const auth = await requireSession(["admin"], "getSiemAuditLogs");
  if (!auth.ok) {
    return {
      success: false,
      message: auth.message,
      data: [],
      pagination: { page: 1, pageSize: 10, totalFiltered: 0, totalPages: 1 },
      summary: { totalAll: 0, critical: 0, warn: 0, info: 0 },
    };
  }

  const pageSize = Math.min(Math.max(1, Number(params?.pageSize) || 10), 10);
  const requestedPage = Math.max(1, Number(params?.page) || 1);
  const search = (params?.search || "").trim();

  const where: Prisma.SecurityAuditLogWhereInput = {};

  if (params?.severity && params.severity !== "ALL" && VALID_AUDIT_SEVERITIES.has(params.severity)) {
    where.severity = params.severity as AuditSeverity;
  }

  if (params?.action && params.action !== "ALL" && VALID_AUDIT_ACTIONS.has(params.action)) {
    where.action = params.action as AuditAction;
  }

  if (params?.role && params.role !== "ALL" && VALID_USER_ROLES.has(params.role)) {
    where.actorRole = params.role as UserRole;
  }

  if (search) {
    where.OR = [
      { actorName: { contains: search, mode: "insensitive" } },
      { targetResource: { contains: search, mode: "insensitive" } },
      { ipAddress: { contains: search, mode: "insensitive" } },
      { detail: { contains: search, mode: "insensitive" } },
    ];
  }

  const timestampFilter: Prisma.DateTimeFilter = {};
  if (params?.fromDateTime) {
    const parsedFrom = new Date(params.fromDateTime);
    if (!Number.isNaN(parsedFrom.getTime())) {
      timestampFilter.gte = parsedFrom;
    }
  }
  if (params?.toDateTime) {
    const parsedTo = new Date(params.toDateTime);
    if (!Number.isNaN(parsedTo.getTime())) {
      timestampFilter.lte = parsedTo;
    }
  }
  if (timestampFilter.gte || timestampFilter.lte) {
    where.timestamp = timestampFilter;
  }

  try {
    const [totalFiltered, severityGroups] = await Promise.all([
      prisma.securityAuditLog.count({ where }),
      prisma.securityAuditLog.groupBy({
        by: ["severity"],
        _count: { _all: true },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(requestedPage, totalPages);

    const logs = await prisma.securityAuditLog.findMany({
      where,
      orderBy: { timestamp: "desc" },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
    });

    const summary = { totalAll: 0, critical: 0, warn: 0, info: 0 };
    for (const grp of severityGroups) {
      const count = grp._count._all;
      summary.totalAll += count;
      if (grp.severity === AuditSeverity.CRITICAL) summary.critical = count;
      else if (grp.severity === AuditSeverity.WARN) summary.warn = count;
      else if (grp.severity === AuditSeverity.INFO) summary.info = count;
    }

    return {
      success: true,
      data: logs.map((l) => ({
        id: l.id,
        timestamp: l.timestamp.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        actorId: l.actorId || "-",
        actorName: l.actorName,
        actorRole: l.actorRole.toUpperCase(),
        action: l.action,
        targetResource: l.targetResource,
        ipAddress: l.ipAddress,
        userAgent: l.userAgent,
        severity: l.severity,
        detail: l.detail,
      })),
      pagination: {
        page: safePage,
        pageSize,
        totalFiltered,
        totalPages,
      },
      summary,
    };
  } catch (err) {
    console.warn("Get SIEM Audit Logs Error:", err);
    return {
      success: false,
      data: [],
      pagination: { page: 1, pageSize, totalFiltered: 0, totalPages: 1 },
      summary: { totalAll: 0, critical: 0, warn: 0, info: 0 },
    };
  }
}

/**
 * Server Action: Simulasi Event Keamanan ke Tabel `security_audit_logs` PostgreSQL
 */
export async function simulateSiemSecurityEventServerAction(
  type: "IDOR" | "HMAC" | "BREAK_GLASS"
) {
  const auth = await requireSession(["admin"], `simulateSiem:${type}`);
  if (!auth.ok) {
    return { success: false, message: auth.message };
  }

  try {
    const payload =
      type === "IDOR"
        ? {
            action: AuditAction.IDOR_BLOCKED,
            targetResource: "/api/rme/record-P102-09",
            severity: AuditSeverity.CRITICAL,
            detail:
              "[Simulasi Uji SIEM] BOLA Guard: Memblokir percobaan akses langsung rekam medis pasien P-102 tanpa consent aktif.",
          }
        : type === "HMAC"
        ? {
            action: AuditAction.HMAC_MISMATCH,
            targetResource: "/api/sync/batch",
            severity: AuditSeverity.CRITICAL,
            detail:
              "[Simulasi Uji SIEM] Deteksi Kripto: Nilai HMAC-SHA256 tidak valid pada transmisi payload RME. Dekripsi diblokir (Fail-Closed).",
          }
        : {
            action: AuditAction.BREAK_GLASS_ACCESS,
            targetResource: "/api/rme/break-glass/P-104",
            severity: AuditSeverity.CRITICAL,
            detail:
              "[Simulasi Uji SIEM] BREAK-GLASS EMERGENCY ACCESS: Aktivasi darurat IGD tercatat dan diteruskan ke regulator.",
          };

    await prisma.securityAuditLog.create({
      data: {
        actorId: auth.session.id,
        actorName: `${auth.session.name} (Uji SIEM)`,
        actorRole: UserRole.admin,
        action: payload.action,
        targetResource: payload.targetResource,
        ipAddress: "127.0.0.1 (Admin SIEM Console)",
        userAgent: "JagaMedis SIEM Simulator",
        severity: payload.severity,
        detail: payload.detail,
      },
    });

    safeRevalidate(["/admin/siem-monitor", "/admin"]);

    return { success: true, message: `Event uji ${payload.action} dicatat di PostgreSQL.` };
  } catch (err) {
    console.warn("Simulate SIEM Error:", err);
    return { success: false, message: "Gagal mencatat simulasi SIEM ke PostgreSQL." };
  }
}
