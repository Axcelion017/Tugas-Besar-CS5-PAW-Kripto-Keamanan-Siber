import "server-only";
import { NextRequest } from "next/server";
import { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  noContentResponse,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { TroubleTicketRouteParams } from "./get";

/**
 * DELETE /api/v1/trouble-tickets/[id]
 * Menarik/menghapus tiket yang masih berstatus `OPEN` (Pemilik atau Admin).
 * Mengembalikan HTTP 409 jika tiket sudah masuk investigasi/selesai.
 */
export async function handleDeleteTroubleTicket(
  request: NextRequest,
  context: TroubleTicketRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    `DELETE ${instance}`
  );
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Tiket Kendala", instance);
  if (!validId.ok) return validId.response;

  try {
    const existing = await prisma.troubleTicket.findUnique({ where: { id: validId.id } });
    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Tiket kendala '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (auth.role !== "admin" && existing.reporterId !== auth.session.id) {
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak berwenang menghapus tiket kendala milik pengguna lain.",
        instance,
      });
    }

    if (existing.status !== TicketStatus.OPEN) {
      return problemResponse({
        slug: "conflict",
        title: "Conflict",
        status: 409,
        detail: `Tiket berstatus ${existing.status} tidak dapat dihapus karena telah masuk proses audit/penanganan.`,
        instance,
      });
    }

    await prisma.troubleTicket.delete({ where: { id: validId.id } });
    safeRevalidate(["/admin/incident-center", "/pasien/tiket-kendala"]);

    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Tiket Kendala");
  }
}
