// lib/crypto/aes-text.ts
// Implementasi AEAD AES-256-GCM (NIST SP 800-38D) untuk payload teks klinis

import { bufToHex, hexToBuf } from "./hex";

export const AES_256_KEY_BYTES = 32; // 256-bit
export const AES_GCM_IV_BYTES = 12; // 96-bit CSPRNG IV (NIST SP 800-38D)
export const AES_GCM_MIN_TAG_BYTES = 16; // 128-bit authentication tag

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

export const encrypt = encryptAES;
export const decrypt = decryptAES;
export const encryptAES_GCM = encryptAES;
export const decryptAES_GCM = decryptAES;
export const aesGcmEncrypt = encryptAES;
export const aesGcmDecrypt = decryptAES;
