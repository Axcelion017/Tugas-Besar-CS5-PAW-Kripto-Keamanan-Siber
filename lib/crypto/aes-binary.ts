// lib/crypto/aes-binary.ts
// Enkripsi & verifikasi integritas Encrypt-then-MAC berkas biner (citra medis) via HKDF + AES-256-GCM + HMAC

import { bufToHex, hexToBuf, isValidHex } from "./hex";
import { deriveSubKeysHKDF } from "./hkdf";
import { generateHMACBytes, verifyHMACBytes } from "./hmac";
import { AES_256_KEY_BYTES, AES_GCM_IV_BYTES, AES_GCM_MIN_TAG_BYTES } from "./aes-text";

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
