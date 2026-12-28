// lib/crypto/canonical-payload.ts
// Serialisasi payload kanonikal deterministik untuk tanda tangan digital Ed25519 (RME & Rujukan)

export interface MedicalRecordSigningInput {
  id: string;
  patientId: string;
  doctorId: string;
  faskesId: string;
  primaryIcd10: string;
  version: number;
  encryptedPayload: string;
  ivHex: string;
  hmacDigest: string;
  parentRecordId?: string | null;
}

export interface ReferralSigningInput {
  id: string;
  patientId: string;
  issuedByDoctorId: string | null;
  sourceFaskesId: string;
  targetFaskesId: string;
  targetSpecialty: string;
  urgency: string;
  clinicalSummary: string;
  diagnosisIcd10?: string | null;
  validUntilIso: string;
}

/**
 * Membangun payload kanonikal deterministik untuk tanda tangan digital Rekam Medis (RME) & Addendum.
 * Mengikat identitas berkas, pasien, dokter penandatangan, versi, ICD-10, ciphertext, IV, dan HMAC.
 */
export function buildMedicalRecordCanonicalPayload(input: MedicalRecordSigningInput): string {
  return [
    "JAGAMEDIS-RME-SIG-V1",
    `ID:${input.id.trim()}`,
    `PATIENT:${input.patientId.trim()}`,
    `DOCTOR:${input.doctorId.trim()}`,
    `FASKES:${input.faskesId.trim()}`,
    `ICD10:${input.primaryIcd10.trim()}`,
    `VERSION:${input.version}`,
    `PARENT:${input.parentRecordId?.trim() || "ROOT"}`,
    `CIPHERTEXT:${input.encryptedPayload.trim().toLowerCase()}`,
    `IV:${input.ivHex.trim().toLowerCase()}`,
    `HMAC:${input.hmacDigest.trim().toLowerCase()}`,
  ].join("|");
}

/**
 * Membangun payload kanonikal deterministik untuk tanda tangan digital Surat Rujukan lintas faskes.
 */
export function buildReferralCanonicalPayload(input: ReferralSigningInput): string {
  return [
    "JAGAMEDIS-REF-SIG-V1",
    `ID:${input.id.trim()}`,
    `PATIENT:${input.patientId.trim()}`,
    `DOCTOR:${input.issuedByDoctorId?.trim() || "SYSTEM"}`,
    `SRC:${input.sourceFaskesId.trim()}`,
    `DST:${input.targetFaskesId.trim()}`,
    `SPEC:${input.targetSpecialty.trim()}`,
    `URGENCY:${input.urgency.trim()}`,
    `ICD10:${input.diagnosisIcd10?.trim() || "NONE"}`,
    `VALID_UNTIL:${input.validUntilIso.trim()}`,
    `SUMMARY:${input.clinicalSummary.trim()}`,
  ].join("|");
}
