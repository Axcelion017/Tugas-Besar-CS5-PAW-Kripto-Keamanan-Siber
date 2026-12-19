import "server-only";
import { NextRequest } from "next/server";
import { AccountStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonPaginatedOk,
  parseQueryParams,
  prismaErrorToProblem,
} from "@/lib/api/problem";
import { VerificationQueueQuerySchema } from "@/lib/validations/api-v1";

/**
 * GET /api/v1/verifications/kyd
 * Antrean pengajuan verifikasi lisensi dokter STR/SIP (e-KYD — khusus peran `admin`).
 */
export async function handleListKydVerifications(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const query = parseQueryParams(request, VerificationQueueQuerySchema, 400);
  if (!query.ok) return query.response;

  try {
    const { page, limit, status } = query.data;
    const where: Prisma.KydSubmissionWhereInput = {};
    if (status) where.status = status as AccountStatus;

    const [total, items] = await prisma.$transaction(async (tx) => {
      const count = await tx.kydSubmission.count({ where });
      const rows = await tx.kydSubmission.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              status: true,
              doctor: { include: { faskes: { select: { id: true, nama: true } } } },
            },
          },
        },
        orderBy: { submittedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      });
      return [count, rows] as const;
    });

    return jsonPaginatedOk(
      items.map((k) => ({
        id: k.id,
        userId: k.userId,
        username: k.user.username,
        email: k.user.email,
        nik: k.nik,
        namaLengkap: k.namaLengkap,
        strNumber: k.strNumber,
        sipNumber: k.sipNumber,
        spesialisasi: k.spesialisasi,
        faskes: k.user.doctor?.faskes || null,
        dokumenStrUrl: k.dokumenStrUrl,
        suratTugasUrl: k.suratTugasUrl,
        watermarkText: k.watermarkText,
        status: k.status,
        alasanPenolakan: k.alasanPenolakan,
        submittedAt: k.submittedAt.toISOString(),
        verifiedAt: k.verifiedAt ? k.verifiedAt.toISOString() : null,
      })),
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Antrean Verifikasi e-KYD");
  }
}
