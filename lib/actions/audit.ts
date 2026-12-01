"use server";

import { prisma } from "@/lib/db/prisma";
import { AuditAction, AuditSeverity, Prisma, UserRole } from "@prisma/client";
import { requireSession } from "@/features/auth/guard";

export interface AuditLogActionResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

export interface PatientAuditQueryParams {
  patientId?: string;
  page?: number;
  pageSize?: number;
  severity?: "ALL" | "INFO" | "WARN";
  action?: string;
  search?: string;
  fromDateTime?: string;
  toDateTime?: string;
}

const VALID_AUDIT_ACTIONS = new Set<string>(Object.values(AuditAction));

/**
 * Server Action: Mengambil Jejak Notifikasi Akses Medis (Audit Log) untuk Pasien
 * Mendukung filter, pencarian, rentang tanggal/waktu, dan paginasi server-side (maksimal 10/halaman).
 * Pasien hanya dapat melihat audit log miliknya sendiri (Anti-BOLA).
 */
export async function getPatientAuditLogsServerAction(
  patientIdOrParams?: string | PatientAuditQueryParams
) {
  const auth = await requireSession(["pasien", "admin"], "getPatientAuditLogs");
  if (!auth.ok) {
    return {
      success: false,
      message: auth.message,
      data: [],
      pagination: { page: 1, pageSize: 10, totalFiltered: 0, totalPages: 1 },
      summary: { totalAll: 0, info: 0, warn: 0 },
    };
  }

  const params: PatientAuditQueryParams =
    typeof patientIdOrParams === "string"
      ? { patientId: patientIdOrParams }
      : patientIdOrParams || {};

  const targetPatientId =
    auth.role === "admin" && params.patientId ? params.patientId : auth.session.id;

  const pageSize = Math.min(Math.max(1, Number(params.pageSize) || 10), 10);
  const requestedPage = Math.max(1, Number(params.page) || 1);
  const search = (params.search || "").trim();

  const ownershipScope: Prisma.SecurityAuditLogWhereInput = {
    OR: [
      { targetResource: { contains: targetPatientId } },
      { actorId: targetPatientId },
      { detail: { contains: targetPatientId } },
    ],
  };

  const andConditions: Prisma.SecurityAuditLogWhereInput[] = [ownershipScope];

  if (params.severity === "INFO") {
    andConditions.push({ severity: AuditSeverity.INFO });
  } else if (params.severity === "WARN") {
    andConditions.push({ severity: { in: [AuditSeverity.WARN, AuditSeverity.CRITICAL] } });
  }

  if (params.action && params.action !== "ALL" && VALID_AUDIT_ACTIONS.has(params.action)) {
    andConditions.push({ action: params.action as AuditAction });
  }

  if (search) {
    andConditions.push({
      OR: [
        { actorName: { contains: search, mode: "insensitive" } },
        { targetResource: { contains: search, mode: "insensitive" } },
        { detail: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const timestampFilter: Prisma.DateTimeFilter = {};
  if (params.fromDateTime) {
    const parsedFrom = new Date(params.fromDateTime);
    if (!Number.isNaN(parsedFrom.getTime())) {
      timestampFilter.gte = parsedFrom;
    }
  }
  if (params.toDateTime) {
    const parsedTo = new Date(params.toDateTime);
    if (!Number.isNaN(parsedTo.getTime())) {
      timestampFilter.lte = parsedTo;
    }
  }
  if (timestampFilter.gte || timestampFilter.lte) {
    andConditions.push({ timestamp: timestampFilter });
  }

  const where: Prisma.SecurityAuditLogWhereInput = { AND: andConditions };

  try {
    const [totalFiltered, severityGroups] = await Promise.all([
      prisma.securityAuditLog.count({ where }),
      prisma.securityAuditLog.groupBy({
        by: ["severity"],
        where: ownershipScope,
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

    const summary = { totalAll: 0, info: 0, warn: 0 };
    for (const grp of severityGroups) {
      const count = grp._count._all;
      summary.totalAll += count;
      if (grp.severity === AuditSeverity.INFO) {
        summary.info += count;
      } else {
        summary.warn += count;
      }
    }

    return {
      success: true,
      data: logs.map((l) => ({
        ...l,
        timestamp: l.timestamp.toISOString(),
      })),
      pagination: {
        page: safePage,
        pageSize,
        totalFiltered,
        totalPages,
      },
      summary,
    };
  } catch (error: unknown) {
    console.warn("Get Patient Audit Logs Error:", error);
    return {
      success: false,
      data: [],
      pagination: { page: 1, pageSize, totalFiltered: 0, totalPages: 1 },
      summary: { totalAll: 0, info: 0, warn: 0 },
    };
  }
}

/**
 * Server Action: Mencatat Notifikasi Kejadian Akses / Keamanan Baru ke PostgreSQL
 * Identitas aktor (actorId, actorName, actorRole) dikunci dari sesi server terverifikasi
 * agar klien tidak dapat memalsukan identitas log SIEM.
 */
export async function createAuditLogServerAction(params: {
  actorId?: string;
  actorName?: string;
  actorRole?: "pasien" | "nakes" | "staf" | "admin";
  action: AuditAction;
  targetResource: string;
  severity?: AuditSeverity;
  detail: string;
}): Promise<AuditLogActionResponse> {
  const auth = await requireSession(["pasien", "nakes", "staf", "admin"], "createAuditLog");
  if (!auth.ok) {
    return { success: false, message: auth.message };
  }

  const { action, targetResource, severity = AuditSeverity.INFO, detail } = params;

  try {
    const roleMap: Record<string, UserRole> = {
      pasien: UserRole.pasien,
      nakes: UserRole.nakes,
      staf: UserRole.staf,
      admin: UserRole.admin,
    };

    const saved = await prisma.securityAuditLog.create({
      data: {
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: roleMap[auth.role] || UserRole.pasien,
        action,
        targetResource,
        ipAddress: "127.0.0.1",
        userAgent: "JagaMedis Web Client",
        severity,
        detail,
      },
    });

    return { success: true, data: saved };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Kesalahan server";
    return { success: false, message: `Gagal mencatat log audit: ${msg}` };
  }
}
