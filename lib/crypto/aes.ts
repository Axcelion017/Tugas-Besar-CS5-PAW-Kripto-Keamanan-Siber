// lib/crypto/aes.ts
// Implementasi AEAD AES-256-GCM (NIST SP 800-38D) untuk payload teks klinis dan citra medis biner.
// Seluruh validasi heksadesimal menggunakan lib/crypto/hex.ts (Fail-Closed),
// pemisahan kunci melalui HKDF-SHA256 (lib/crypto/hkdf.ts), dan HMAC melalui Web Crypto (lib/crypto/hmac.ts).

import { bufToHex, hexToBuf, isValidHex } from "./hex";
import { deriveSubKeysHKDF } from "./hkdf";
import { generateHMACBytes, verifyHMACBytes } from "./hmac";

const AES_256_KEY_BYTES = 32; // 256-bit
const AES_GCM_IV_BYTES = 12; // 96-bit CSPRNG IV (NIST SP 800-38D)
const AES_GCM_MIN_TAG_BYTES = 16; // 128-bit authentication tag

/**
 * Fungsi Enkripsi AES-256-GCM dengan dukungan AAD (Additional Authenticated Data).
 */
export async function encryptAES(
  plaintext: string,
  keyHex: string,
  aadText?: string
): Promise<{ ciphertext: string; iv: string; aad?: string }> {
  if (typeof plaintext !== "string") {
    throw new Error("Plaintext enkripsi AES-256-GCM harus berupa string.");
  }

  const encoder = new TextEncoder();
  const rawKey = hexToBuf(keyHex, {
    exactBytes: AES_256_KEY_BYTES,
    label: "Kunci AES-256-GCM",
  });
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  const algorithmParams: AesGcmParams = {
    name: "AES-GCM",
    iv: iv as BufferSource,
    tagLength: 128,
  };

  if (aadText) {
    algorithmParams.additionalData = encoder.encode(aadText) as BufferSource;
  }

  const encryptedBuf = await crypto.subtle.encrypt(
    algorithmParams,
    cryptoKey,
    encoder.encode(plaintext) as BufferSource
  );

  return {
    ciphertext: bufToHex(encryptedBuf),
    iv: bufToHex(iv),
    aad: aadText,
  };
}

/**
 * Fungsi Dekripsi AES-256-GCM dengan validasi heksadesimal ketat dan verifikasi AAD.
 */
export async function decryptAES(
  ciphertextHex: string,
  ivHex: string,
  keyHex: string,
  aadText?: string
): Promise<string> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const rawKey = hexToBuf(keyHex, {
    exactBytes: AES_256_KEY_BYTES,
    label: "Kunci AES-256-GCM",
  });
  const iv = hexToBuf(ivHex, {
    exactBytes: AES_GCM_IV_BYTES,
    label: "IV 96-bit AES-GCM",
  });
  const ciphertextBuf = hexToBuf(ciphertextHex, {
    minBytes: AES_GCM_MIN_TAG_BYTES,
    label: "Ciphertext AES-GCM",
  });

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey as BufferSource,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const algorithmParams: AesGcmParams = {
    name: "AES-GCM",
    iv: iv as BufferSource,
    tagLength: 128,
  };

  if (aadText) {
    algorithmParams.additionalData = encoder.encode(aadText) as BufferSource;
  }

  const decryptedBuf = await crypto.subtle.decrypt(
    algorithmParams,
    cryptoKey,
    ciphertextBuf as BufferSource
  );

  return decoder.decode(decryptedBuf);
}

/**
 * Enkripsi berkas biner (citra medis Rontgen/USG/Lab) dengan pemisahan kunci HKDF-SHA256 konsisten:
 * sub-kunci `encKeyHex` dipakai untuk AES-256-GCM dan sub-kunci `macKeyHex` untuk Web Crypto HMAC-SHA256.
 */
export async function encryptBinaryAttachment(
  binaryBuffer: ArrayBuffer,
  masterKeyHex: string,
  aadText?: string,
  hkdfContextId?: string
): Promise<{ ciphertextBuffer: ArrayBuffer; ivHex: string; binaryHmac: string }> {
  const encoder = new TextEncoder();
  const contextLabel = hkdfContextId || aadText || "binary-attachment";
  const { encKeyHex, macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, contextLabel);

  const rawEncKey = hexToBuf(encKeyHex, {
    exactBytes: AES_256_KEY_BYTES,
    label: "Sub-kunci Enkripsi HKDF",
  });
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawEncKey as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  const algorithmParams: AesGcmParams = {
    name: "AES-GCM",
    iv: iv as BufferSource,
    tagLength: 128,
  };

  if (aadText) {
    algorithmParams.additionalData = encoder.encode(aadText) as BufferSource;
  }

  const encryptedBuf = await crypto.subtle.encrypt(
    algorithmParams,
    cryptoKey,
    binaryBuffer as BufferSource
  );

  const binaryHmac = await generateHMACBytes(encryptedBuf as BufferSource, macKeyHex);

  return {
    ciphertextBuffer: encryptedBuf,
    ivHex: bufToHex(iv),
    binaryHmac,
  };
}

/**
 * Verifikasi integritas HMAC-SHA256 berkas biner secara constant-time via W3C Web Crypto API
 * menggunakan sub-kunci MAC hasil derivasi HKDF.
 */
export async function verifyBinaryAttachmentHMAC(
  ciphertextBuffer: ArrayBuffer,
  expectedHmacHex: string,
  masterKeyHex: string,
  aadText?: string,
  hkdfContextId?: string
): Promise<boolean> {
  if (!isValidHex(expectedHmacHex, 64) || !isValidHex(masterKeyHex, 64)) {
    return false;
  }

  try {
    const contextLabel = hkdfContextId || aadText || "binary-attachment";
    const { macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, contextLabel);
    return await verifyHMACBytes(ciphertextBuffer as BufferSource, expectedHmacHex, macKeyHex);
  } catch {
    return false;
  }
}

/**
 * Dekripsi berkas biner (citra medis) dengan sub-kunci enkripsi HKDF terpisah.
 * Bila `options.expectedHmacHex` disertakan, HMAC diverifikasi dulu via Web Crypto (Encrypt-then-MAC).
 */
export async function decryptBinaryAttachment(
  ciphertextBuffer: ArrayBuffer,
  ivHex: string,
  masterKeyHex: string,
  aadText?: string,
  options?: { expectedHmacHex?: string; hkdfContextId?: string }
): Promise<ArrayBuffer> {
  if (ciphertextBuffer.byteLength < AES_GCM_MIN_TAG_BYTES) {
    throw new Error("Ciphertext biner terlalu pendek untuk memuat tag autentikasi AES-GCM 128-bit.");
  }

  const encoder = new TextEncoder();
  const contextLabel = options?.hkdfContextId || aadText || "binary-attachment";

  if (options?.expectedHmacHex !== undefined) {
    const hmacValid = await verifyBinaryAttachmentHMAC(
      ciphertextBuffer,
      options.expectedHmacHex,
      masterKeyHex,
      aadText,
      contextLabel
    );
    if (!hmacValid) {
      throw new Error("HMAC integritas berkas biner tidak cocok (Fail-Closed).");
    }
  }

  const { encKeyHex } = await deriveSubKeysHKDF(masterKeyHex, contextLabel);
  const rawEncKey = hexToBuf(encKeyHex, {
    exactBytes: AES_256_KEY_BYTES,
    label: "Sub-kunci Dekripsi HKDF",
  });
  const iv = hexToBuf(ivHex, {
    exactBytes: AES_GCM_IV_BYTES,
    label: "IV 96-bit Berkas Biner",
  });

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawEncKey as BufferSource,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const algorithmParams: AesGcmParams = {
    name: "AES-GCM",
    iv: iv as BufferSource,
    tagLength: 128,
  };

  if (aadText) {
    algorithmParams.additionalData = encoder.encode(aadText) as BufferSource;
  }

  return await crypto.subtle.decrypt(
    algorithmParams,
    cryptoKey,
    ciphertextBuffer as BufferSource
  );
}

export const encrypt = encryptAES;
export const decrypt = decryptAES;
export const encryptAES_GCM = encryptAES;
export const decryptAES_GCM = decryptAES;
export const aesGcmEncrypt = encryptAES;
export const aesGcmDecrypt = decryptAES;
