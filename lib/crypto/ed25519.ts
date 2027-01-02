// lib/crypto/ed25519.ts
// Operasi Tanda Tangan Digital Asimetris Ed25519 (RFC 8032 / NIST FIPS 186-5) via W3C Web Crypto API

import { bufToHex, hexToBuf, isValidHex } from "./hex";
import { decodePem, encodePem, PKCS8_FOOTER, PKCS8_HEADER, SPKI_FOOTER, SPKI_HEADER } from "./pem";

export const ED25519_ALGORITHM = "Ed25519" as const;
export const ED25519_SIGNATURE_BYTES = 64;
export const ED25519_SIGNATURE_HEX_LENGTH = ED25519_SIGNATURE_BYTES * 2; // 128 karakter hex

export interface GeneratedEd25519KeyPair {
  algorithm: typeof ED25519_ALGORITHM;
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeySpkiHex: string;
  fingerprintSha256: string;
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
