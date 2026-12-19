"use server";

import { prisma } from "@/lib/db/prisma";
import {
  buildMedicalRecordCanonicalPayload,
  buildReferralCanonicalPayload,
} from "@/lib/crypto";
import { requireSession } from "@/features/auth/guard";
import {
  hasActiveEncounterForDoctor,
  hasValidGrantForDoctor,
} from "@/features/medical-records/helpers";
import { verifyClinicalArtifactSignature } from "./signing-service";
import type { SignatureVerificationSummary } from "./key-policy";

/**
 * Verifikasi tanda tangan digital Ed25519 on-demand atas RME atau Surat Rujukan dengan Anti-BOLA.
 */
export async function verifyDocumentSignatureServerAction(input: {
  artifactType: "MEDICAL_RECORD" | "REFERRAL";
  artifactId: string;
}): Promise<{ success: boolean; summary?: SignatureVerificationSummary; message?: string }> {
  const auth = await requireSession(
    ["pasien", "nakes", "staf", "admin"],
    `/verify-signature/${input.artifactId}`
  );
  if (!auth.ok) return { success: false, message: auth.message };

  if (input.artifactType === "MEDICAL_RECORD") {
    const record = await prisma.medicalRecord.findUnique({
      where: { id: input.artifactId },
      include: {
        patient: { include: { accessGrants: true, appointments: true } },
      },
    });
    if (!record) return { success: false, message: "Rekam medis tidak ditemukan." };

    const allowed =
      auth.role === "admin" ||
      (auth.role === "pasien" && record.patientId === auth.session.id) ||
      (auth.role === "nakes" &&
        (record.doctorId === auth.session.id ||
          hasValidGrantForDoctor(record.patient.accessGrants, auth.session.id, auth.session.faskesId) ||
          hasActiveEncounterForDoctor(record.patient.appointments, auth.session.id)));

    if (!allowed) return { success: false, message: "Akses verifikasi rekam medis ditolak." };

    const canonical = buildMedicalRecordCanonicalPayload({
      id: record.id,
      patientId: record.patientId,
      doctorId: record.doctorId,
      faskesId: record.faskesId,
      primaryIcd10: record.primaryIcd10,
      version: record.version,
      encryptedPayload: record.encryptedPayload,
      ivHex: record.ivHex,
      hmacDigest: record.hmacDigest,
      parentRecordId: record.parentRecordId,
    });

    const summary = await verifyClinicalArtifactSignature({
      artifactType: "MEDICAL_RECORD",
      artifactId: record.id,
      canonicalPayload: canonical,
      signatureHex: record.signatureHex,
      signingKeyId: record.signingKeyId,
      signedAt: record.signedAt,
      signatureAlgorithm: record.signatureAlgorithm,
      actorContext: {
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        targetResource: `/medical-records/${record.id}/signature`,
      },
    });
    return { success: true, summary };
  }

  const ref = await prisma.referral.findUnique({ where: { id: input.artifactId } });
  if (!ref) return { success: false, message: "Surat rujukan tidak ditemukan." };

  const userFaskesId = auth.session.faskesId || "";
  const allowed =
    auth.role === "admin" ||
    (auth.role === "pasien" && ref.patientId === auth.session.id) ||
    ((auth.role === "staf" || auth.role === "nakes") &&
      (ref.sourceFaskesId === userFaskesId ||
        ref.targetFaskesId === userFaskesId ||
        ref.issuedByDoctorId === auth.session.id));

  if (!allowed) return { success: false, message: "Akses verifikasi surat rujukan ditolak." };

  const canonical = buildReferralCanonicalPayload({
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
  });

  const summary = await verifyClinicalArtifactSignature({
    artifactType: "REFERRAL",
    artifactId: ref.id,
    canonicalPayload: canonical,
    signatureHex: ref.signatureHex,
    signingKeyId: ref.signingKeyId,
    signedAt: ref.signedAt,
    signatureAlgorithm: ref.signatureAlgorithm,
    actorContext: {
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.role,
      targetResource: `/referrals/${ref.id}/signature`,
    },
  });
  return { success: true, summary };
}
