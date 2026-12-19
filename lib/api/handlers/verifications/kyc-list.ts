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
 * GET /api/v1/verifications/kyc
 * Antrean pengajuan verifikasi identitas e-KYC pasien (khusus peran `admin`).
 */
export async function handleListKycVerifications(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const query = parseQueryParams(request, VerificationQueueQuerySchema, 400);
  if (!query.ok) return query.response;

  try {
    const { page, limit, status } = query.data;
    const where: Prisma.KycSubmissionWhereInput = {};
    if (status) where.status = status as AccountStatus;

    const [total, items] = await prisma.$transaction(async (tx) => {
      const count = await tx.kycSubmission.count({ where });
      const rows = await tx.kycSubmission.findMany({
        where,
        include: {
          user: { select: { id: true, username: true, email: true, status: true } },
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
        birthDate: k.birthDate.toISOString().split("T")[0],
        alamat: k.alamat,
        ktpUrl: k.ktpUrl,
        selfieUrl: k.selfieUrl,
        watermarkText: k.watermarkText,
        status: k.status,
        alasanPenolakan: k.alasanPenolakan,
        submittedAt: k.submittedAt.toISOString(),
        verifiedAt: k.verifiedAt ? k.verifiedAt.toISOString() : null,
      })),
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Antrean Verifikasi e-KYC");
  }
}
