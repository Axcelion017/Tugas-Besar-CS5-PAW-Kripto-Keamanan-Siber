import "server-only";
import { NextRequest } from "next/server";
import { Prisma, TicketCategory, TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";

const VALID_TICKET_STATUSES = new Set<string>(Object.values(TicketStatus));
const VALID_TICKET_CATEGORIES = new Set<string>(Object.values(TicketCategory));

/**
 * GET /api/v1/trouble-tickets
 * Daftar tiket kendala sistem/sengketa data (Non-admin hanya melihat miliknya — UR-P08, UR-A05).
 */
export async function handleListTroubleTickets(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    "GET /api/v1/trouble-tickets"
  );
  if (!auth.ok) return auth.response;

  const statusParam = request.nextUrl.searchParams.get("status")?.trim();
  const kategoriParam = request.nextUrl.searchParams.get("kategori")?.trim();

  if (statusParam && !VALID_TICKET_STATUSES.has(statusParam)) {
    return problemResponse({
      slug: "validation-error",
      title: "Invalid Query Parameter",
      status: 422,
      detail: `Status tiket '${statusParam}' tidak dikenal (OPEN, INVESTIGATING, atau RESOLVED).`,
      instance,
      errors: [{ field: "status", message: "Status tiket tidak dikenal.", code: "invalid_value" }],
    });
  }

  if (kategoriParam && !VALID_TICKET_CATEGORIES.has(kategoriParam)) {
    return problemResponse({
      slug: "validation-error",
      title: "Invalid Query Parameter",
      status: 422,
      detail: `Kategori tiket '${kategoriParam}' tidak dikenal (BUG, SYNC_FAIL, DATA_MISMATCH, OTHER).`,
      instance,
      errors: [{ field: "kategori", message: "Kategori tiket tidak dikenal.", code: "invalid_value" }],
    });
  }

  const where: Prisma.TroubleTicketWhereInput = {
    ...(auth.role === "admin" ? {} : { reporterId: auth.session.id }),
    ...(statusParam ? { status: statusParam as TicketStatus } : {}),
    ...(kategoriParam ? { kategori: kategoriParam as TicketCategory } : {}),
  };

  try {
    const tickets = await prisma.troubleTicket.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(
      tickets.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
        resolvedAt: t.resolvedAt ? t.resolvedAt.toISOString() : null,
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Tiket Kendala");
  }
}
