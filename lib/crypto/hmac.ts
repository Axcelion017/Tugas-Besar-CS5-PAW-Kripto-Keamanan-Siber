// lib/crypto/hmac.ts
// Implementasi HMAC-SHA256 berbasis W3C Web Crypto API (RFC 2104 / NIST SP 800-107).
// Seluruh verifikasi integritas menggunakan crypto.subtle.verify("HMAC", ...) (constant-time)
// dengan validasi input heksadesimal ketat tanpa koersi NaN.

import { bufToHex, hexToBuf, isValidHex } from "./hex";

const HMAC_KEY_BYTES = 32; // 256-bit key (64 karakter hex)
const HMAC_DIGEST_HEX_LENGTH = 64; // SHA-256 = 32 bytes = 64 karakter hex

/**
 * Menghasilkan digest HMAC-SHA256 atas data biner menggunakan kunci 256-bit (64 karakter hex).
 */
export async function generateHMACBytes(data: BufferSource, keyHex: string): Promise<string> {
  const rawKey = hexToBuf(keyHex, {
    exactBytes: HMAC_KEY_BYTES,
    label: "Kunci HMAC-SHA256",
  });

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, data);
  return bufToHex(signature);
}

/**
 * Menghasilkan digest HMAC-SHA256 atas pesan teks UTF-8 menggunakan kunci 256-bit (64 karakter hex).
 */
export async function generateHMAC(message: string, keyHex: string): Promise<string> {
  if (typeof message !== "string") {
    throw new Error("Pesan masukan untuk HMAC-SHA256 harus berupa string.");
  }
  const encoder = new TextEncoder();
  return generateHMACBytes(encoder.encode(message) as BufferSource, keyHex);
}

/**
 * Verifikasi integritas HMAC-SHA256 data biner secara constant-time menggunakan W3C Web Crypto API
 * `crypto.subtle.verify("HMAC", ...)` untuk mencegah Timing Attack (CWE-208 / NIST SP 800-107).
 * Validasi heksadesimal ketat: menolak non-hex, spasi, 0x, atau panjang tidak tepat 64 hex.
 */
export async function verifyHMACBytes(
  data: BufferSource,
  expectedHmacHex: string,
  keyHex: string
): Promise<boolean> {
  if (
    !isValidHex(expectedHmacHex, HMAC_DIGEST_HEX_LENGTH) ||
    !isValidHex(keyHex, HMAC_KEY_BYTES * 2)
  ) {
    return false;
  }

  try {
    const rawKey = hexToBuf(keyHex, {
      exactBytes: HMAC_KEY_BYTES,
      label: "Kunci HMAC-SHA256",
    });
    const expectedSig = hexToBuf(expectedHmacHex, {
      exactBytes: 32,
      label: "Digest HMAC-SHA256",
    });

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      rawKey as BufferSource,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    return await crypto.subtle.verify(
      "HMAC",
      cryptoKey,
      expectedSig as BufferSource,
      data
    );
  } catch {
    return false;
  }
}

/**
 * Verifikasi integritas HMAC-SHA256 pesan teks UTF-8 secara constant-time melalui Web Crypto API.
 */
export async function verifyHMAC(
  message: string,
  expectedHmacHex: string,
  keyHex: string
): Promise<boolean> {
  if (typeof message !== "string") {
    return false;
  }
  const encoder = new TextEncoder();
  return verifyHMACBytes(encoder.encode(message) as BufferSource, expectedHmacHex, keyHex);
}

export const createHMAC = generateHMAC;
export const hmacSha256Sign = generateHMAC;
export const hmacSha256Verify = verifyHMAC;
