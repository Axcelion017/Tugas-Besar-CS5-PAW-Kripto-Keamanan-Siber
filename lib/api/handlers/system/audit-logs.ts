import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { AuditAction, AuditSeverity, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  parseQueryParams,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { AuditLogsQuerySchema } from "@/lib/validations/api-v1";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";

/**
 * GET /api/v1/audit-logs
 * Jejak audit akses pribadi pasien (Anti-BOLA UU PDP) dan umpan forensik SIEM global untuk Admin
 * dilengkapi digest integritas SHA-256 (`integrityDigestSha256`) untuk ekspor tamper-evident.
 */
export async function handleListAuditLogs(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const query = parseQueryParams(request, AuditLogsQuerySchema, 400);
  if (!query.ok) return query.response;

  const { page, limit, severity, action, q, patientId, from, to } = query.data;

  // Anti-BOLA: Pasien dilarang meminta log milik patientId lain
  if (auth.role === "pasien" && patientId && patientId !== auth.session.id) {
    const meta = extractRequestMeta(request);
    await recordSecurityAuditBestEffort({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.role,
      action: AuditAction.IDOR_BLOCKED,
      targetResource: instance,
      severity: AuditSeverity.CRITICAL,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      detail: `BOLA Guard: Pasien ${auth.session.id} mencoba membaca audit log pasien ${patientId}.`,
    });
    return problemResponse({
      slug: "forbidden",
      title: "Forbidden",
      status: 403,
      detail: "Anda hanya berwenang melihat jejak audit milik akun Anda sendiri.",
      instance,
    });
  }

  try {
    const andConditions: Prisma.SecurityAuditLogWhereInput[] = [];

    if (auth.role === "pasien") {
      const ownId = auth.session.id;
      andConditions.push({
        OR: [
          { actorId: ownId },
          { targetResource: { contains: ownId } },
          { detail: { contains: ownId } },
        ],
      });
    } else if (patientId) {
      andConditions.push({
        OR: [
          { actorId: patientId },
          { targetResource: { contains: patientId } },
          { detail: { contains: patientId } },
        ],
      });
    }

    if (severity) andConditions.push({ severity: severity as AuditSeverity });
    if (action) andConditions.push({ action: action as AuditAction });
    if (q) {
      andConditions.push({
        OR: [
          { actorName: { contains: q, mode: "insensitive" } },
          { targetResource: { contains: q, mode: "insensitive" } },
          { detail: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    const timestampFilter: Prisma.DateTimeFilter = {};
    if (from) {
      const parsedFrom = new Date(from);
      if (Number.isNaN(parsedFrom.getTime())) {
        return problemResponse({
          slug: "bad-request",
          title: "Bad Request",
          status: 400,
          detail: "Parameter query 'from' bukan tanggal ISO-8601 yang valid.",
          instance,
          errors: [{ field: "from", message: "Format tanggal ISO-8601 tidak valid." }],
        });
      }
      timestampFilter.gte = parsedFrom;
    }
    if (to) {
      const parsedTo = new Date(to);
      if (Number.isNaN(parsedTo.getTime())) {
        return problemResponse({
          slug: "bad-request",
          title: "Bad Request",
          status: 400,
          detail: "Parameter query 'to' bukan tanggal ISO-8601 yang valid.",
          instance,
          errors: [{ field: "to", message: "Format tanggal ISO-8601 tidak valid." }],
        });
      }
      timestampFilter.lte = parsedTo;
    }
    if (timestampFilter.gte || timestampFilter.lte) {
      andConditions.push({ timestamp: timestampFilter });
    }

    const where: Prisma.SecurityAuditLogWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, rows] = await prisma.$transaction(async (tx) => {
      const count = await tx.securityAuditLog.count({ where });
      const items = await tx.securityAuditLog.findMany({
        where,
        orderBy: { timestamp: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      });
      return [count, items] as const;
    });

    const serialized = rows.map((log) => ({
      id: log.id,
      actorId: log.actorId,
      actorName: log.actorName,
      actorRole: log.actorRole,
      action: log.action,
      targetResource: log.targetResource,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      severity: log.severity,
      detail: log.detail,
      timestamp: log.timestamp.toISOString(),
    }));

    const integrityDigestSha256 = createHash("sha256")
      .update(JSON.stringify(serialized))
      .digest("hex");

    return NextResponse.json(
      {
        data: serialized,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          scope: auth.role === "admin" ? "global-siem" : "patient-self",
          integrityDigestSha256,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Audit Log SIEM");
  }
}
