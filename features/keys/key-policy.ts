// features/keys/key-policy.ts
// Kebijakan Siklus Hidup Kunci Tanda Tangan Digital Ed25519 (NIST SP 800-57 / RFC 5280).
// Murni isomorfik agar dapat dipakai di server, UI, dan unit test tanpa dependensi DB.

export type SigningKeyStatusValue = "ACTIVE" | "ROTATED" | "REVOKED" | "COMPROMISED";

export type SignatureVerificationStatus =
  | "VERIFIED_ACTIVE"
  | "VERIFIED_HISTORICAL_ROTATED"
  | "VERIFIED_PRE_COMPROMISE"
  | "REJECTED_POST_ROTATION"
  | "REJECTED_REVOKED"
  | "REJECTED_COMPROMISED"
  | "REJECTED_CRYPTO_INVALID"
  | "UNSIGNED";

export interface SigningKeyLifecycleSnapshot {
  id: string;
  doctorId: string;
  status: SigningKeyStatusValue;
  version: number;
  fingerprintSha256: string;
  createdAt: Date;
  rotatedAt?: Date | null;
  revokedAt?: Date | null;
  compromisedAt?: Date | null;
  revokeReason?: string | null;
}

export interface KeyPolicyEvaluation {
  allowed: boolean;
  status: SignatureVerificationStatus;
  reason: string;
}

export interface SignatureVerificationSummary {
  verified: boolean;
  status: SignatureVerificationStatus;
  algorithm: string | null;
  signingKeyId: string | null;
  fingerprintShort: string | null;
  signedAt: string | null;
  doctorName?: string | null;
  keyVersion?: number | null;
  keyStatus?: SigningKeyStatusValue | null;
  message: string;
}

/**
 * Mengevaluasi status siklus hidup kunci pada saat dokumen ditandatangani (`signedAt`).
 * - ACTIVE: sah penuh (`VERIFIED_ACTIVE`).
 * - ROTATED: dokumen historis yang ditandatangani sebelum `rotatedAt` tetap sah
 *   (`VERIFIED_HISTORICAL_ROTATED`); tanda tangan pasca-rotasi ditolak (`REJECTED_POST_ROTATION`).
 * - COMPROMISED: dokumen yang ditandatangani pada/sesudah `compromisedAt` (atau jika
 *   `compromisedAt` tidak diketahui) ditolak gagal-tertutup (`REJECTED_COMPROMISED`);
 *   dokumen sebelum waktu kompromi tetap dapat diverifikasi dengan peringatan (`VERIFIED_PRE_COMPROMISE`).
 * - REVOKED: ditolak gagal-tertutup (`REJECTED_REVOKED`).
 */
export function evaluateSigningKeyLifecycle(
  key: SigningKeyLifecycleSnapshot,
  signedAt: Date | null | undefined
): KeyPolicyEvaluation {
  if (key.status === "ACTIVE") {
    return {
      allowed: true,
      status: "VERIFIED_ACTIVE",
      reason: `Tanda tangan sah menggunakan kunci aktif Ed25519 v${key.version}.`,
    };
  }

  if (key.status === "ROTATED") {
    if (signedAt && key.rotatedAt && signedAt.getTime() <= key.rotatedAt.getTime()) {
      return {
        allowed: true,
        status: "VERIFIED_HISTORICAL_ROTATED",
        reason: `Tanda tangan historis sah: diterbitkan sebelum rotasi kunci v${key.version} (${key.rotatedAt.toISOString()}).`,
      };
    }
    return {
      allowed: false,
      status: "REJECTED_POST_ROTATION",
      reason: `Ditolak: kunci v${key.version} sudah dirotasi dan tidak boleh menerbitkan tanda tangan baru.`,
    };
  }

  if (key.status === "COMPROMISED") {
    if (signedAt && key.compromisedAt && signedAt.getTime() < key.compromisedAt.getTime()) {
      return {
        allowed: true,
        status: "VERIFIED_PRE_COMPROMISE",
        reason: `Tanda tangan historis diterbitkan sebelum waktu insiden kompromi kunci (${key.compromisedAt.toISOString()}).`,
      };
    }
    return {
      allowed: false,
      status: "REJECTED_COMPROMISED",
      reason: `Ditolak (Fail-Closed): kunci v${key.version} berstatus COMPROMISED${key.revokeReason ? ` (${key.revokeReason})` : ""}.`,
    };
  }

  return {
    allowed: false,
    status: "REJECTED_REVOKED",
    reason: `Ditolak (Fail-Closed): kunci v${key.version} telah dicabut${key.revokeReason ? ` (${key.revokeReason})` : ""}.`,
  };
}
