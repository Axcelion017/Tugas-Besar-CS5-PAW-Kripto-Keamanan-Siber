import "server-only";
import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";

export type TroubleTicketRouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/trouble-tickets/[id]
 * Detail tiket kendala (Admin atau pelapor pemilik tiket — Anti-BOLA).
 */
export async function handleGetTroubleTicket(
  request: NextRequest,
  context: TroubleTicketRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    `GET ${instance}`
  );
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Tiket Kendala", instance);
  if (!validId.ok) return validId.response;

  try {
    const ticket = await prisma.troubleTicket.findUnique({ where: { id: validId.id } });
    if (!ticket) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Tiket kendala '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (auth.role !== "admin" && ticket.reporterId !== auth.session.id) {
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
        detail: `BOLA Guard: Pengguna ${auth.session.id} mencoba membaca tiket kendala ${validId.id} milik pelapor lain.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak berwenang melihat tiket kendala milik pengguna lain.",
        instance,
      });
    }

    return jsonOk({
      ...ticket,
      createdAt: ticket.createdAt.toISOString(),
      resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Tiket Kendala");
  }
}
