import "server-only";
import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { buildReferralCanonicalPayload } from "@/lib/crypto";
import { verifyClinicalArtifactSignature } from "@/features/keys/signing-service";

export type ReferralRouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/referrals/[id]
 * Detail surat rujukan dengan penegakan Anti-BOLA lintas pasien & lintas faskes.
 */
export async function handleGetReferral(
  request: NextRequest,
  context: ReferralRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "nakes", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Surat Rujukan", instance);
  if (!validId.ok) return validId.response;

  try {
    const ref = await prisma.referral.findUnique({
      where: { id: validId.id },
      include: {
        patient: { select: { id: true, name: true, mrn: true } },
        issuedByDoctor: { select: { id: true, name: true, specialty: true } },
        sourceFaskes: { select: { id: true, nama: true, kota: true } },
        targetFaskes: { select: { id: true, nama: true, kota: true } },
      },
    });

    if (!ref) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Surat rujukan '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    const userFaskesId = auth.session.faskesId || "";
    const isUnauthorizedPasien = auth.role === "pasien" && ref.patientId !== auth.session.id;
    const isUnauthorizedFaskes =
      (auth.role === "staf" || auth.role === "nakes") &&
      ref.sourceFaskesId !== userFaskesId &&
      ref.targetFaskesId !== userFaskesId &&
      ref.issuedByDoctorId !== auth.session.id;

    if (isUnauthorizedPasien || isUnauthorizedFaskes) {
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
        detail: `BOLA Guard: ${auth.role} ${auth.session.id} mencoba mengakses rujukan ${validId.id} tanpa wewenang.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak memiliki wewenang untuk melihat surat rujukan ini.",
        instance,
      });
    }

    const signatureVerification = ref.signatureHex
      ? await verifyClinicalArtifactSignature({
          artifactType: "REFERRAL",
          artifactId: ref.id,
          canonicalPayload: buildReferralCanonicalPayload({
            id: ref.id,
            patientId: ref.patientId,
            issuedByDoctorId: ref.issuedByDoctorId,
            sourceFaskesId: ref.sourceFaskesId,
            targetFaskesId: ref.targetFaskesId,
            targetSpecialty: ref.targetSpecialty,
            urgency: ref.urgency,
            clinicalSummary: ref.clinicalSummary,
            diagnosisIcd10: ref.diagnosisIcd10,
            validUntilIso: ref.validUntil.toISOString(),
          }),
          signatureHex: ref.signatureHex,
          signingKeyId: ref.signingKeyId,
          signedAt: ref.signedAt,
          signatureAlgorithm: ref.signatureAlgorithm,
          actorContext: {
            actorId: auth.session.id,
            actorName: auth.session.name,
            actorRole: auth.role,
            targetResource: instance,
          },
        })
      : null;

    return jsonOk({
      ...ref,
      signedAt: ref.signedAt ? ref.signedAt.toISOString() : null,
      ...(signatureVerification ? { signatureVerification } : {}),
      validUntil: ref.validUntil.toISOString(),
      createdAt: ref.createdAt.toISOString(),
      updatedAt: ref.updatedAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}
