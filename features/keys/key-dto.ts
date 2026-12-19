// features/keys/key-dto.ts
// DTO publik kunci tanda tangan Ed25519 (Anti-BOPLA: kunci privat terenkripsi tidak pernah diekspos ke klien).

import type { SigningKeyStatus } from "@prisma/client";
import { formatFingerprintShort } from "@/lib/crypto";
import type { SigningKeyStatusValue } from "./key-policy";

export interface PublicSigningKeyDTO {
  id: string;
  doctorId: string;
  doctorName: string;
  doctorStrNumber: string;
  doctorSpecialty: string;
  algorithm: string;
  publicKeyPem: string;
  fingerprintSha256: string;
  fingerprintShort: string;
  status: SigningKeyStatusValue;
  version: number;
  rotatedAt: string | null;
  revokedAt: string | null;
  compromisedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
  signedRecordsCount: number;
  signedReferralsCount: number;
}

export function serializePublicKey(row: {
  id: string;
  doctorId: string;
  algorithm: string;
  publicKeyPem: string;
  fingerprintSha256: string;
  status: SigningKeyStatus;
  version: number;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  compromisedAt: Date | null;
  revokeReason: string | null;
  createdAt: Date;
  doctor: { name: string; strNumber: string; specialty: string };
  _count: { medicalRecords: number; referrals: number };
}): PublicSigningKeyDTO {
  return {
    id: row.id,
    doctorId: row.doctorId,
    doctorName: row.doctor.name,
    doctorStrNumber: row.doctor.strNumber,
    doctorSpecialty: row.doctor.specialty,
    algorithm: row.algorithm,
    publicKeyPem: row.publicKeyPem,
    fingerprintSha256: row.fingerprintSha256,
    fingerprintShort: formatFingerprintShort(row.fingerprintSha256),
    status: row.status as SigningKeyStatusValue,
    version: row.version,
    rotatedAt: row.rotatedAt ? row.rotatedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    compromisedAt: row.compromisedAt ? row.compromisedAt.toISOString() : null,
    revokeReason: row.revokeReason,
    createdAt: row.createdAt.toISOString(),
    signedRecordsCount: row._count.medicalRecords,
    signedReferralsCount: row._count.referrals,
  };
}
