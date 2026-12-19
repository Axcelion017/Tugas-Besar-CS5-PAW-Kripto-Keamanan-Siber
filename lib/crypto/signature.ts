// lib/crypto/signature.ts
// Implementasi Tanda Tangan Digital Asimetris Ed25519 (RFC 8032 / NIST FIPS 186-5)
// menggunakan W3C Web Crypto API (isomorfik Node.js 24 & browser modern),
// pembungkusan kunci privat (Key Wrapping) HKDF + AES-256-GCM + AAD,
// serta verifikasi ketat gagal-tertutup (Fail-Closed).

import { encryptAES, decryptAES } from "./aes";
import { bufToHex, hexToBuf, isValidHex } from "./hex";
import { deriveSubKeysHKDF } from "./hkdf";

export const ED25519_ALGORITHM = "Ed25519" as const;
export const ED25519_SIGNATURE_BYTES = 64;
export const ED25519_SIGNATURE_HEX_LENGTH = ED25519_SIGNATURE_BYTES * 2; // 128 karakter hex

const SPKI_HEADER = "-----BEGIN PUBLIC KEY-----";
const SPKI_FOOTER = "-----END PUBLIC KEY-----";
const PKCS8_HEADER = "-----BEGIN PRIVATE KEY-----";
const PKCS8_FOOTER = "-----END PRIVATE KEY-----";

export interface GeneratedEd25519KeyPair {
  algorithm: typeof ED25519_ALGORITHM;
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeySpkiHex: string;
  fingerprintSha256: string;
}

export interface KeyWrapContext {
  doctorId: string;
  keyId: string;
}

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

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodePem(derBytes: Uint8Array, header: string, footer: string): string {
  const b64 = bytesToBase64(derBytes);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `${header}\n${lines.join("\n")}\n${footer}`;
}

function decodePem(pem: string, header: string, footer: string, label: string): Uint8Array {
  if (typeof pem !== "string") {
    throw new Error(`${label} harus berupa string PEM yang valid.`);
  }
  const trimmed = pem.trim();
  if (!trimmed.startsWith(header) || !trimmed.endsWith(footer)) {
    throw new Error(`${label} tidak memiliki penanda PEM yang sah.`);
  }
  const body = trimmed
    .slice(header.length, trimmed.length - footer.length)
    .replace(/\s+/g, "");
  if (body.length === 0 || !/^[A-Za-z0-9+/=]+$/.test(body)) {
    throw new Error(`${label} mengandung karakter base64 yang tidak valid.`);
  }
  return base64ToBytes(body);
}

function buildKeyWrapAad(context: KeyWrapContext): string {
  const doctorId = context.doctorId.trim();
  const keyId = context.keyId.trim();
  if (!doctorId || !keyId) {
    throw new Error("Konteks pembungkusan kunci (doctorId dan keyId) wajib diisi.");
  }
  return `KEYWRAP|DOCTOR:${doctorId}|KEY:${keyId}|ALG:ED25519`;
}

/**
 * Menghitung fingerprint SHA-256 (64 karakter hex) atas representasi SPKI DER kunci publik Ed25519.
 */
export async function computePublicKeyFingerprint(publicKeyPem: string): Promise<string> {
  const spkiBytes = decodePem(publicKeyPem, SPKI_HEADER, SPKI_FOOTER, "Kunci publik Ed25519");
  const digest = await crypto.subtle.digest("SHA-256", spkiBytes as BufferSource);
  return bufToHex(digest);
}

/**
 * Memformat fingerprint SHA-256 menjadi potongan pendek mudah dibaca untuk UI verifikasi e-KYD.
 */
export function formatFingerprintShort(fingerprintSha256: string): string {
  if (!isValidHex(fingerprintSha256, 64)) {
    return "INVALID-FINGERPRINT";
  }
  const upper = fingerprintSha256.toUpperCase();
  return `${upper.slice(0, 4)}:${upper.slice(4, 8)}:${upper.slice(8, 12)}:${upper.slice(12, 16)}...${upper.slice(-8)}`;
}

/**
 * Membangkitkan pasangan kunci Ed25519 baru (256-bit) menggunakan CSPRNG bawaan W3C Web Crypto API.
 */
export async function generateEd25519KeyPair(): Promise<GeneratedEd25519KeyPair> {
  const keyPair = (await crypto.subtle.generateKey(
    { name: ED25519_ALGORITHM },
    true,
    ["sign", "verify"]
  )) as CryptoKeyPair;

  const spkiBuf = await crypto.subtle.exportKey("spki", keyPair.publicKey);
  const pkcs8Buf = await crypto.subtle.exportKey("pkcs8", keyPair.privateKey);
  const spkiBytes = new Uint8Array(spkiBuf);
  const pkcs8Bytes = new Uint8Array(pkcs8Buf);

  const publicKeyPem = encodePem(spkiBytes, SPKI_HEADER, SPKI_FOOTER);
  const privateKeyPem = encodePem(pkcs8Bytes, PKCS8_HEADER, PKCS8_FOOTER);
  const fingerprintSha256 = await computePublicKeyFingerprint(publicKeyPem);

  return {
    algorithm: ED25519_ALGORITHM,
    publicKeyPem,
    privateKeyPem,
    publicKeySpkiHex: bufToHex(spkiBytes),
    fingerprintSha256,
  };
}

/**
 * Membungkus (encrypt-at-rest) kunci privat PKCS#8 Ed25519 dengan Key Encryption Key (KEK)
 * menggunakan HKDF-SHA256 + AES-256-GCM + 96-bit CSPRNG IV + AAD terikat identitas dokter & kunci.
 */
export async function wrapPrivateKeyWithKek(
  privateKeyPem: string,
  kekHex: string,
  context: KeyWrapContext
): Promise<{ encryptedPrivateKeyHex: string; privateKeyIvHex: string }> {
  // Validasi format PEM sebelum dibungkus
  decodePem(privateKeyPem, PKCS8_HEADER, PKCS8_FOOTER, "Kunci privat Ed25519");

  const { encKeyHex } = await deriveSubKeysHKDF(
    kekHex,
    `ed25519-key-wrap:${context.doctorId.trim()}`
  );
  const aad = buildKeyWrapAad(context);
  const encrypted = await encryptAES(privateKeyPem.trim(), encKeyHex, aad);

  return {
    encryptedPrivateKeyHex: encrypted.ciphertext,
    privateKeyIvHex: encrypted.iv,
  };
}

/**
 * Membuka bungkus kunci privat PKCS#8 Ed25519 dari penyimpanan terenkripsi (Fail-Closed).
 * Menolak apabila KEK salah, AAD (doctorId/keyId) tidak cocok, atau ciphertext/IV termodifikasi.
 */
export async function unwrapPrivateKeyWithKek(
  encryptedPrivateKeyHex: string,
  privateKeyIvHex: string,
  kekHex: string,
  context: KeyWrapContext
): Promise<string> {
  const { encKeyHex } = await deriveSubKeysHKDF(
    kekHex,
    `ed25519-key-wrap:${context.doctorId.trim()}`
  );
  const aad = buildKeyWrapAad(context);
  const pem = await decryptAES(encryptedPrivateKeyHex, privateKeyIvHex, encKeyHex, aad);
  // Pastikan hasil dekripsi adalah PEM PKCS#8 yang sah
  decodePem(pem, PKCS8_HEADER, PKCS8_FOOTER, "Kunci privat Ed25519 terdekripsi");
  return pem;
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

/**
 * Menandatangani payload kanonikal menggunakan kunci privat Ed25519 (RFC 8032).
 * Mengembalikan tanda tangan 64 byte (128 karakter heksadesimal huruf kecil).
 */
export async function signEd25519(
  canonicalPayload: string,
  privateKeyPem: string
): Promise<string> {
  if (typeof canonicalPayload !== "string" || canonicalPayload.length === 0) {
    throw new Error("Payload penandatanganan Ed25519 wajib berupa string tidak kosong.");
  }

  const pkcs8Bytes = decodePem(
    privateKeyPem,
    PKCS8_HEADER,
    PKCS8_FOOTER,
    "Kunci privat Ed25519"
  );
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pkcs8Bytes as BufferSource,
    { name: ED25519_ALGORITHM },
    false,
    ["sign"]
  );

  const encoded = new TextEncoder().encode(canonicalPayload);
  const signatureBuf = await crypto.subtle.sign(
    { name: ED25519_ALGORITHM },
    privateKey,
    encoded as BufferSource
  );
  return bufToHex(signatureBuf);
}

/**
 * Memverifikasi tanda tangan digital Ed25519 secara gagal-tertutup (Fail-Closed).
 * Menolak setiap hex yang rusak, panjang != 64 byte, PEM tidak sah, atau data termodifikasi.
 */
export async function verifyEd25519(
  canonicalPayload: string,
  signatureHex: string,
  publicKeyPem: string
): Promise<boolean> {
  if (typeof canonicalPayload !== "string" || canonicalPayload.length === 0) {
    return false;
  }
  if (!isValidHex(signatureHex, ED25519_SIGNATURE_HEX_LENGTH)) {
    return false;
  }

  try {
    const spkiBytes = decodePem(
      publicKeyPem,
      SPKI_HEADER,
      SPKI_FOOTER,
      "Kunci publik Ed25519"
    );
    const publicKey = await crypto.subtle.importKey(
      "spki",
      spkiBytes as BufferSource,
      { name: ED25519_ALGORITHM },
      false,
      ["verify"]
    );

    const signatureBytes = hexToBuf(signatureHex, {
      exactBytes: ED25519_SIGNATURE_BYTES,
      label: "Tanda tangan Ed25519",
    });
    const encoded = new TextEncoder().encode(canonicalPayload);

    return await crypto.subtle.verify(
      { name: ED25519_ALGORITHM },
      publicKey,
      signatureBytes as BufferSource,
      encoded as BufferSource
    );
  } catch {
    return false;
  }
}
