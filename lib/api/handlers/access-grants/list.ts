import "server-only";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import { jsonOk, prismaErrorToProblem } from "@/lib/api/problem";

/**
 * GET /api/v1/access-grants
 * Mengambil daftar persetujuan izin akses RME (Pasien hanya miliknya; Admin bisa filter `?patientId=`).
 */
export async function handleListAccessGrants(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "admin"], "GET /api/v1/access-grants");
  if (!auth.ok) return auth.response;

  const patientIdFilter = request.nextUrl.searchParams.get("patientId")?.trim();
  const where =
    auth.role === "admin"
      ? patientIdFilter
        ? { patientId: patientIdFilter }
        : {}
      : { patientId: auth.session.id };

  try {
    const grants = await prisma.accessGrant.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(
      grants.map((g) => ({
        ...g,
        validUntil: g.validUntil.toISOString(),
        revokedAt: g.revokedAt ? g.revokedAt.toISOString() : null,
        createdAt: g.createdAt.toISOString(),
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Izin Akses");
  }
}
