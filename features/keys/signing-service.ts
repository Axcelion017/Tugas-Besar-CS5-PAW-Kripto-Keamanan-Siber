import "server-only";
import { createHash } from "node:crypto";
import { AuditAction, AuditSeverity, SigningKeyStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  ED25519_ALGORITHM,
  buildMedicalRecordCanonicalPayload,
  buildReferralCanonicalPayload,
  formatFingerprintShort,
  isValidHex,
  signEd25519,
  unwrapPrivateKeyWithKek,
  verifyEd25519,
  type MedicalRecordSigningInput,
  type ReferralSigningInput,
} from "@/lib/crypto";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import {
  evaluateSigningKeyLifecycle,
  type SignatureVerificationSummary,
  type SigningKeyStatusValue,
} from "./key-policy";

export interface SigningMetadataFields {
  signatureHex: string;
  signingKeyId: string;
  signedAt: Date;
  signatureAlgorithm: typeof ED25519_ALGORITHM;
}

/**
 * Mengambil Key Encryption Key (KEK) 256-bit (64 karakter hex) dari environment server
 * untuk membungkus/membuka kunci privat Ed25519 di PostgreSQL.
 */
export function resolveKeyWrapKekHex(): string {
  const rawEnv = process.env.SIGNING_KEY_WRAP_SECRET?.trim();
  if (rawEnv) {
    if (isValidHex(rawEnv, 64)) {
      return rawEnv.toLowerCase();
    }
    return createHash("sha256").update(rawEnv, "utf8").digest("hex");
  }

  const fallbackSecret = process.env.BETTER_AUTH_SECRET?.trim();
  if (fallbackSecret) {
    return createHash("sha256")
      .update(`jagamedis-kek-fallback:${fallbackSecret}`, "utf8")
      .digest("hex");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SIGNING_KEY_WRAP_SECRET wajib disetel pada lingkungan produksi untuk melindungi kunci privat Ed25519."
    );
  }

  return createHash("sha256")
    .update("jagamedis-local-dev-kek-do-not-use-in-production", "utf8")
    .digest("hex");
}

function getSigningKeyRepository() {
  const repo = (
    prisma as unknown as {
      doctorSigningKey?: typeof prisma.doctorSigningKey;
    }
  ).doctorSigningKey;
  return repo && typeof repo.findFirst === "function" ? repo : null;
}

async function signCanonicalForDoctor(
  doctorId: string,
  canonicalPayload: string
): Promise<SigningMetadataFields | null> {
  const keyRepo = getSigningKeyRepository();
  if (!keyRepo) return null;

  const activeKey = await keyRepo.findFirst({
    where: {
      doctorId,
      status: SigningKeyStatus.ACTIVE,
    },
    orderBy: { version: "desc" },
  });

  if (!activeKey) return null;

  const kekHex = resolveKeyWrapKekHex();
  const privateKeyPem = await unwrapPrivateKeyWithKek(
    activeKey.encryptedPrivateKeyHex,
    activeKey.privateKeyIvHex,
    kekHex,
    { doctorId, keyId: activeKey.id }
  );

  const signatureHex = await signEd25519(canonicalPayload, privateKeyPem);
  return {
    signatureHex,
    signingKeyId: activeKey.id,
    signedAt: new Date(),
    signatureAlgorithm: ED25519_ALGORITHM,
  };
}

/**
 * Menandatangani berkas RME / Addendum secara otomatis bila dokter memiliki kunci Ed25519 ACTIVE.
 * Aman terhadap test mock Prisma tanpa model `doctorSigningKey`.
 */
export async function trySignMedicalRecordForDoctor(
  input: MedicalRecordSigningInput
): Promise<SigningMetadataFields | null> {
  try {
    const canonical = buildMedicalRecordCanonicalPayload(input);
    return await signCanonicalForDoctor(input.doctorId, canonical);
  } catch {
    return null;
  }
}

/**
 * Menandatangani Surat Rujukan secara otomatis bila dokter penerbit memiliki kunci Ed25519 ACTIVE.
 */
export async function trySignReferralForDoctor(
  input: ReferralSigningInput
): Promise<SigningMetadataFields | null> {
  if (!input.issuedByDoctorId) return null;
  try {
    const canonical = buildReferralCanonicalPayload(input);
    return await signCanonicalForDoctor(input.issuedByDoctorId, canonical);
  } catch {
    return null;
  }
}

/**
 * Memverifikasi tanda tangan digital Ed25519 + status siklus hidup kunci (ACTIVE/ROTATED/REVOKED/COMPROMISED).
 * Gagal-tertutup (Fail-Closed) dan mencatat peristiwa `SIGNATURE_INVALID` ke SIEM apabila tidak valid.
 */
export async function verifyClinicalArtifactSignature(params: {
  artifactType: "MEDICAL_RECORD" | "REFERRAL";
  artifactId: string;
  canonicalPayload: string;
  signatureHex?: string | null;
  signingKeyId?: string | null;
  signedAt?: Date | null;
  signatureAlgorithm?: string | null;
  actorContext?: {
    actorId: string;
    actorName: string;
    actorRole: "pasien" | "nakes" | "staf" | "admin";
    targetResource: string;
  };
}): Promise<SignatureVerificationSummary> {
  const signedAtIso = params.signedAt ? params.signedAt.toISOString() : null;

  if (!params.signatureHex || !params.signingKeyId) {
    return {
      verified: false,
      status: "UNSIGNED",
      algorithm: params.signatureAlgorithm ?? null,
      signingKeyId: params.signingKeyId ?? null,
      fingerprintShort: null,
      signedAt: signedAtIso,
      message: "Dokumen belum memiliki tanda tangan digital Ed25519.",
    };
  }

  const keyRepo = getSigningKeyRepository();
  if (!keyRepo || typeof keyRepo.findUnique !== "function") {
    return {
      verified: false,
      status: "UNSIGNED",
      algorithm: params.signatureAlgorithm ?? ED25519_ALGORITHM,
      signingKeyId: params.signingKeyId,
      fingerprintShort: null,
      signedAt: signedAtIso,
      message: "Registri kunci publik tidak tersedia pada konteks uji saat ini.",
    };
  }

  const key = await keyRepo.findUnique({
    where: { id: params.signingKeyId },
    include: {
      doctor: { select: { name: true } },
    },
  });

  if (!key) {
    if (params.actorContext) {
      await recordSecurityAuditBestEffort({
        actorId: params.actorContext.actorId,
        actorName: params.actorContext.actorName,
        actorRole: params.actorContext.actorRole,
        action: AuditAction.SIGNATURE_INVALID,
        targetResource: params.actorContext.targetResource,
        severity: AuditSeverity.CRITICAL,
        detail: `Verifikasi tanda tangan ${params.artifactType} ${params.artifactId} gagal: kunci publik ${params.signingKeyId} tidak ditemukan di registri.`,
      });
    }
    return {
      verified: false,
      status: "REJECTED_CRYPTO_INVALID",
      algorithm: params.signatureAlgorithm ?? ED25519_ALGORITHM,
      signingKeyId: params.signingKeyId,
      fingerprintShort: null,
      signedAt: signedAtIso,
      message: "Ditolak (Fail-Closed): kunci publik penandatangan tidak terdaftar di registri e-KYD.",
    };
  }

  const fpShort = formatFingerprintShort(key.fingerprintSha256);
  const cryptoOk = await verifyEd25519(
    params.canonicalPayload,
    params.signatureHex,
    key.publicKeyPem
  );

  if (!cryptoOk) {
    if (params.actorContext) {
      await recordSecurityAuditBestEffort({
        actorId: params.actorContext.actorId,
        actorName: params.actorContext.actorName,
        actorRole: params.actorContext.actorRole,
        action: AuditAction.SIGNATURE_INVALID,
        targetResource: params.actorContext.targetResource,
        severity: AuditSeverity.CRITICAL,
        detail: `ALERTA KRIPTOGRAFI: Tanda tangan Ed25519 tidak cocok untuk ${params.artifactType} ${params.artifactId} (kunci ${key.id}, FP ${fpShort}). Indikasi manipulasi isi dokumen.`,
      });
    }
    return {
      verified: false,
      status: "REJECTED_CRYPTO_INVALID",
      algorithm: key.algorithm,
      signingKeyId: key.id,
      fingerprintShort: fpShort,
      signedAt: signedAtIso,
      doctorName: key.doctor?.name ?? null,
      keyVersion: key.version,
      keyStatus: key.status as SigningKeyStatusValue,
      message:
        "Tanda tangan Ed25519 TIDAK VALID — payload dokumen telah berubah atau tidak cocok dengan kunci publik dokter.",
    };
  }

  const lifecycle = evaluateSigningKeyLifecycle(
    {
      id: key.id,
      doctorId: key.doctorId,
      status: key.status as SigningKeyStatusValue,
      version: key.version,
      fingerprintSha256: key.fingerprintSha256,
      createdAt: key.createdAt,
      rotatedAt: key.rotatedAt,
      revokedAt: key.revokedAt,
      compromisedAt: key.compromisedAt,
      revokeReason: key.revokeReason,
    },
    params.signedAt
  );

  if (!lifecycle.allowed && params.actorContext) {
    await recordSecurityAuditBestEffort({
      actorId: params.actorContext.actorId,
      actorName: params.actorContext.actorName,
      actorRole: params.actorContext.actorRole,
      action: AuditAction.SIGNATURE_INVALID,
      targetResource: params.actorContext.targetResource,
      severity: AuditSeverity.CRITICAL,
      detail: `Verifikasi ${params.artifactType} ${params.artifactId} ditolak oleh kebijakan siklus hidup kunci (${lifecycle.status}): ${lifecycle.reason}`,
    });
  }

  return {
    verified: lifecycle.allowed,
    status: lifecycle.status,
    algorithm: key.algorithm,
    signingKeyId: key.id,
    fingerprintShort: fpShort,
    signedAt: signedAtIso,
    doctorName: key.doctor?.name ?? null,
    keyVersion: key.version,
    keyStatus: key.status as SigningKeyStatusValue,
    message: lifecycle.reason,
  };
}
