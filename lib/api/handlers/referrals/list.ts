import "server-only";
import { NextRequest } from "next/server";
import { Prisma, ReferralStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonPaginatedOk,
  parseQueryParams,
  prismaErrorToProblem,
} from "@/lib/api/problem";
import { ReferralsQuerySchema } from "@/lib/validations/api-v1";

/**
 * GET /api/v1/referrals
 * Daftar surat rujukan lintas faskes ter-scope otomatis berdasarkan peran (`pasien`/`staf`/`nakes`/`admin`).
 */
export async function handleListReferrals(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "nakes", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const query = parseQueryParams(request, ReferralsQuerySchema, 400);
  if (!query.ok) return query.response;

  try {
    const { page, limit, status, direction } = query.data;
    const where: Prisma.ReferralWhereInput = {};
    const faskesId = auth.session.faskesId || "FAS-01";

    if (auth.role === "pasien") {
      where.patientId = auth.session.id;
    } else if (auth.role === "nakes" || auth.role === "staf") {
      if (direction === "incoming") {
        where.targetFaskesId = faskesId;
      } else if (direction === "outgoing") {
        where.sourceFaskesId = faskesId;
      } else {
        where.OR = [{ sourceFaskesId: faskesId }, { targetFaskesId: faskesId }];
      }
    }

    if (status) where.status = status as ReferralStatus;

    const [total, rows] = await prisma.$transaction(async (tx) => {
      const count = await tx.referral.count({ where });
      const items = await tx.referral.findMany({
        where,
        include: {
          patient: { select: { id: true, name: true, mrn: true } },
          issuedByDoctor: { select: { id: true, name: true, specialty: true } },
          sourceFaskes: { select: { id: true, nama: true, kota: true } },
          targetFaskes: { select: { id: true, nama: true, kota: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      });
      return [count, items] as const;
    });

    return jsonPaginatedOk(
      rows.map((r) => ({
        ...r,
        validUntil: r.validUntil.toISOString(),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}
