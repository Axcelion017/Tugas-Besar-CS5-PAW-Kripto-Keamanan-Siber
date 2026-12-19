import "server-only";
import { NextRequest } from "next/server";
import { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonObject,
  prismaErrorToProblem,
  validatePathId,
  zodProblemResponse,
} from "@/lib/api/problem";
import { UpdateTroubleTicketApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { TroubleTicketRouteParams } from "./get";

/**
 * PATCH /api/v1/trouble-tickets/[id]
 * Memperbarui status penanganan tiket (`OPEN`, `INVESTIGATING`, `RESOLVED`) khusus Admin Regulator (UR-A05).
 */
export async function handleUpdateTroubleTicket(
  request: NextRequest,
  context: TroubleTicketRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Tiket Kendala", instance);
  if (!validId.ok) return validId.response;

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const parsed = UpdateTroubleTicketApiSchema.safeParse(jsonBody.data);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, instance, 422);
  }

  const nextStatus = parsed.data.status as TicketStatus;

  try {
    const updated = await prisma.troubleTicket.update({
      where: { id: validId.id },
      data: {
        status: nextStatus,
        resolvedAt: nextStatus === TicketStatus.RESOLVED ? new Date() : null,
      },
    });

    safeRevalidate(["/admin/incident-center", "/pasien/tiket-kendala"]);

    return jsonOk({
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Tiket Kendala");
  }
}
