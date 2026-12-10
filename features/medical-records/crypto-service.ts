import {
  encryptAES,
  decryptAES,
  encryptBinaryAttachment,
  decryptBinaryAttachment,
} from "@/lib/crypto/aes";
import { generateHMAC, verifyHMAC } from "@/lib/crypto/hmac";
import { deriveSubKeysHKDF } from "@/lib/crypto/hkdf";
import { bufToHex, hexToBuf, isValidHex } from "@/lib/crypto/hex";

/**
 * Format Kanonikal Tunggal Payload SOAP Rekam Medis JagaMedis (Permenkes 24/2022).
 * Seluruh alur penulisan (periksa dokter, tambah resep/lab/tindakan) dan pembacaan
 * (portal pasien & pasien-lookup dokter) wajib menggunakan struktur seragam ini.
 */
export interface CanonicalSoapPayload {
  subjective: string;
  vitalSigns?: {
    systolic?: number;
    diastolic?: number;
    heartRate?: number;
    temperature?: number;
    respiratoryRate?: number;
    spo2?: number;
  };
  assessment?: {
    icd10?: string;
    desc?: string;
  };
  plan?: {
    resep?: string[];
    tindakan?: string;
  };
  labResults?: Array<{
    test: string;
    value: string;
    ref: string;
    notes?: string;
  }>;
  meta?: {
    dokterId?: string;
    dokterNama?: string;
    dokterStr?: string;
    faskesNama?: string;
    timestamp?: string;
  };
  [key: string]: unknown;
}

export interface RecordCryptoContext {
  patientId: string;
  recordId: string;
  version: number;
}

export interface AttachmentCryptoContext {
  attachmentId: string;
  patientId: string;
}

export interface EncryptedMedicalPayloadBundle {
  encryptedPayload: string;
  ivHex: string;
  hmacDigest: string;
  aad: string;
}

export interface EncryptedAttachmentBundle {
  encryptedBlobHex: string;
  ivHex: string;
  hmacDigest: string;
  aad: string;
}

export type DecryptMedicalRecordResult =
  | {
      ok: true;
      hmacValid: true;
      mode: "hkdf-aead";
      data: CanonicalSoapPayload;
    }
  | {
      ok: false;
      hmacValid: boolean;
      errorCode: "MISSING_KEY" | "INVALID_FORMAT" | "HMAC_MISMATCH" | "DECRYPT_FAILED";
      message: string;
    };

export const STATIC_FORBIDDEN_IV = "1234567890abcdef12345678";
export const EMPTY_SHA256_HMAC =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

/**
 * Validasi ketat Master Key 256-bit (tepat 64 karakter heksadesimal murni tanpa spasi/awalan 0x).
 */
export function isValidMasterKeyHex(keyHex?: string | null): keyHex is string {
  return isValidHex(keyHex, 64);
}

/**
 * Membangun Additional Authenticated Data (AAD) deterministik untuk mengikat ciphertext
 * ke konteks pasien, nomor berkas, dan versi addendum tertentu (NIST SP 800-38D).
 */
export function buildRecordAad(ctx: RecordCryptoContext): string {
  return `PATIENT:${ctx.patientId}|RECORD:${ctx.recordId}|V:${ctx.version}`;
}

/**
 * Membangun AAD deterministik untuk lampiran citra medis terenkripsi.
 */
export function buildAttachmentAad(ctx: AttachmentCryptoContext): string {
  return `ATTACHMENT:${ctx.attachmentId}|PATIENT:${ctx.patientId}`;
}

/**
 * Mengenkripsi payload SOAP menggunakan:
 * 1. HKDF-SHA256 (RFC 5869) untuk memisahkan encKey dan macKey secara konsisten.
 * 2. AES-256-GCM (NIST SP 800-38D) dengan IV acak 96-bit CSPRNG dan AAD terikat.
 * 3. Encrypt-then-MAC HMAC-SHA256 atas ciphertext menggunakan macKey terpisah.
 */
export async function encryptMedicalRecordPayload(
  payload: CanonicalSoapPayload,
  masterKeyHex: string,
  ctx: RecordCryptoContext
): Promise<EncryptedMedicalPayloadBundle> {
  if (!isValidMasterKeyHex(masterKeyHex)) {
    throw new Error(
      "Kunci enkripsi 256-bit (tepat 64 karakter hex murni) milik pasien tidak tersedia atau tidak valid."
    );
  }

  const aad = buildRecordAad(ctx);
  const { encKeyHex, macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, ctx.patientId);
  const plaintext = JSON.stringify(payload);

  const { ciphertext, iv } = await encryptAES(plaintext, encKeyHex, aad);
  const hmacDigest = await generateHMAC(ciphertext, macKeyHex);

  return {
    encryptedPayload: ciphertext,
    ivHex: iv,
    hmacDigest,
    aad,
  };
}

/**
 * Mendekripsi dan memverifikasi integritas berkas RME dengan prinsip FAIL-CLOSED MURNI
 * serta pemisahan kunci HKDF konsisten (tanpa jalur fallback key-reuse master key).
 */
export async function decryptMedicalRecordPayload(
  record: {
    encryptedPayload: string;
    ivHex: string;
    hmacDigest: string;
  },
  masterKeyHex: string | null | undefined,
  ctx: RecordCryptoContext
): Promise<DecryptMedicalRecordResult> {
  if (!isValidMasterKeyHex(masterKeyHex)) {
    return {
      ok: false,
      hmacValid: false,
      errorCode: "MISSING_KEY",
      message:
        "Kunci enkripsi Zero-Knowledge 256-bit pasien tidak tersedia atau format hex tidak valid. Konten rekam medis dikunci (Fail-Closed).",
    };
  }

  const rawPayload = record.encryptedPayload;
  const rawIv = record.ivHex;
  const rawHmac = record.hmacDigest;

  if (
    !isValidHex(rawPayload) ||
    rawPayload.length < 32 ||
    !isValidHex(rawIv, 24) ||
    !isValidHex(rawHmac, 64) ||
    rawIv.toLowerCase() === STATIC_FORBIDDEN_IV ||
    rawHmac.toLowerCase() === EMPTY_SHA256_HMAC
  ) {
    return {
      ok: false,
      hmacValid: false,
      errorCode: "INVALID_FORMAT",
      message:
        "Format heksadesimal ciphertext, IV 96-bit, atau digest HMAC-SHA256 tidak memenuhi standar AEAD. Dekripsi ditolak (Fail-Closed).",
    };
  }

  const aad = buildRecordAad(ctx);
  const { encKeyHex, macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, ctx.patientId);

  // Verifikasi HMAC-SHA256 secara constant-time via W3C Web Crypto API sebelum dekripsi (Encrypt-then-MAC)
  const hkdfHmacValid = await verifyHMAC(rawPayload, rawHmac, macKeyHex);
  if (!hkdfHmacValid) {
    return {
      ok: false,
      hmacValid: false,
      errorCode: "HMAC_MISMATCH",
      message:
        "PERINGATAN INTEGRITAS: Tanda tangan HMAC-SHA256 tidak cocok! Data diduga telah dimanipulasi atau kunci tidak sesuai. Konten medis diblokir (Fail-Closed).",
    };
  }

  try {
    const plaintext = await decryptAES(rawPayload, rawIv, encKeyHex, aad);
    const parsed = JSON.parse(plaintext) as CanonicalSoapPayload;
    return {
      ok: true,
      hmacValid: true,
      mode: "hkdf-aead",
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      hmacValid: false,
      errorCode: "DECRYPT_FAILED",
      message:
        "Tag autentikasi AES-256-GCM atau AAD konteks pasien tidak cocok. Konten rekam medis diblokir (Fail-Closed).",
    };
  }
}

/**
 * Enkripsi lampiran citra medis biner secara konsisten menggunakan HKDF-SHA256 (`patientId`),
 * AES-256-GCM + AAD (`ATTACHMENT:{id}|PATIENT:{patientId}`), dan Web Crypto HMAC-SHA256.
 */
export async function encryptMedicalAttachment(
  rawBytes: Uint8Array,
  masterKeyHex: string,
  ctx: AttachmentCryptoContext
): Promise<EncryptedAttachmentBundle> {
  if (!isValidMasterKeyHex(masterKeyHex)) {
    throw new Error("Kunci enkripsi 256-bit pasien tidak valid untuk enkripsi lampiran.");
  }

  const aad = buildAttachmentAad(ctx);
  const copy = new Uint8Array(rawBytes.byteLength);
  copy.set(rawBytes);

  const { ciphertextBuffer, ivHex, binaryHmac } = await encryptBinaryAttachment(
    copy.buffer,
    masterKeyHex,
    aad,
    ctx.patientId
  );

  return {
    encryptedBlobHex: bufToHex(ciphertextBuffer),
    ivHex,
    hmacDigest: binaryHmac,
    aad,
  };
}

/**
 * Verifikasi Web Crypto HMAC & dekripsi lampiran citra medis biner (Fail-Closed).
 */
export async function decryptMedicalAttachment(
  attachment: { encryptedBlobHex: string; ivHex: string; hmacDigest: string },
  masterKeyHex: string,
  ctx: AttachmentCryptoContext
): Promise<Uint8Array> {
  if (!isValidMasterKeyHex(masterKeyHex)) {
    throw new Error("Kunci enkripsi 256-bit pasien tidak valid (Fail-Closed).");
  }

  const ciphertextBytes = hexToBuf(attachment.encryptedBlobHex, {
    minBytes: 16,
    label: "Ciphertext Lampiran Medis",
  });
  const copy = new Uint8Array(ciphertextBytes.byteLength);
  copy.set(ciphertextBytes);

  const aad = buildAttachmentAad(ctx);
  const plainBuf = await decryptBinaryAttachment(copy.buffer, attachment.ivHex, masterKeyHex, aad, {
    expectedHmacHex: attachment.hmacDigest,
    hkdfContextId: ctx.patientId,
  });

  return new Uint8Array(plainBuf);
}
