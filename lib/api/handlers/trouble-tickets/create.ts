import "server-only";
import { NextRequest } from "next/server";
import { TicketCategory, TicketStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonObject,
  prismaErrorToProblem,
  zodProblemResponse,
} from "@/lib/api/problem";
import { TroubleTicketSchema } from "@/lib/validations/patient";
import { safeRevalidate } from "@/lib/utils/revalidate";

const ROLE_MAP: Record<string, UserRole> = {
  pasien: UserRole.pasien,
  nakes: UserRole.nakes,
  staf: UserRole.staf,
  admin: UserRole.admin,
};

/**
 * POST /api/v1/trouble-tickets
 * Membuat laporan kendala/sengketa data baru (UR-P08).
 */
export async function handleCreateTroubleTicket(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "staf", "nakes", "admin"],
    "POST /api/v1/trouble-tickets"
  );
  if (!auth.ok) return auth.response;

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const parsed = TroubleTicketSchema.safeParse(jsonBody.data);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, instance, 422);
  }

  const { kategori, judul, deskripsi } = parsed.data;
  const ticketId = `TCK-${Date.now().toString().slice(-6)}`;

  try {
    const created = await prisma.troubleTicket.create({
      data: {
        id: ticketId,
        reporterId: auth.session.id,
        reporterName: auth.session.name,
        reporterRole: ROLE_MAP[auth.role] || UserRole.pasien,
        faskesId: auth.session.faskesId || null,
        kategori: kategori as TicketCategory,
        judul,
        deskripsi,
        status: TicketStatus.OPEN,
      },
    });

    safeRevalidate(["/pasien/tiket-kendala", "/admin/incident-center"]);

    return jsonOk(
      {
        ...created,
        createdAt: created.createdAt.toISOString(),
        resolvedAt: created.resolvedAt ? created.resolvedAt.toISOString() : null,
      },
      201,
      { Location: `/api/v1/trouble-tickets/${created.id}` }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Tiket Kendala");
  }
}
