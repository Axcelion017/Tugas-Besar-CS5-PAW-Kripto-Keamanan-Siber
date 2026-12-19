import "server-only";
import { NextRequest } from "next/server";
import { AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { VerificationDecisionApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { VerificationRouteParams } from "./kyc-decide";

/**
 * PATCH /api/v1/verifications/kyd/[id]
 * Keputusan verifikasi kredensial dokter STR/SIP (`VERIFIED` atau `REJECTED` dengan alasan wajib). Khusus `admin`.
 */
export async function handleDecideKydVerification(
  request: NextRequest,
  context: VerificationRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Pengajuan e-KYD", instance);
  if (!validId.ok) return validId.response;

  const parsed = await parseJsonBody(request, VerificationDecisionApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const existing = await prisma.kydSubmission.findUnique({ where: { id: validId.id } });
    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Pengajuan e-KYD '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (
      existing.status === AccountStatus.VERIFIED ||
      existing.status === AccountStatus.REJECTED
    ) {
      return problemResponse({
        slug: "conflict",
        title: "Conflict",
        status: 409,
        detail: `Pengajuan e-KYD '${validId.id}' sudah diputuskan sebelumnya (${existing.status}).`,
        instance,
      });
    }

    const nextStatus =
      parsed.data.status === "VERIFIED" ? AccountStatus.VERIFIED : AccountStatus.REJECTED;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const kyd = await tx.kydSubmission.update({
        where: { id: validId.id },
        data: {
          status: nextStatus,
          alasanPenolakan: nextStatus === AccountStatus.REJECTED ? parsed.data.alasanPenolakan : null,
          verifiedAt: now,
        },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: { status: nextStatus },
      });

      await tx.doctor.updateMany({
        where: { userId: existing.userId },
        data: { isActive: nextStatus === AccountStatus.VERIFIED },
      });

      return kyd;
    });

    safeRevalidate(["/admin", "/admin/verifikasi-kyd"]);

    return jsonOk({
      id: updated.id,
      userId: updated.userId,
      strNumber: updated.strNumber,
      sipNumber: updated.sipNumber,
      status: updated.status,
      alasanPenolakan: updated.alasanPenolakan,
      verifiedAt: updated.verifiedAt ? updated.verifiedAt.toISOString() : null,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Pengajuan e-KYD");
  }
}
