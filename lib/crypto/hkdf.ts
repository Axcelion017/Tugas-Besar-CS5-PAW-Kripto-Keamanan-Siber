// lib/crypto/hkdf.ts
// Implementasi HKDF (HMAC-based Extract-and-Expand Key Derivation Function - RFC 5869)
// Memenuhi Rubrik Kriptografi K3: Pemisahan kunci per tujuan (Key Separation) secara konsisten.

import { bufToHex, hexToBuf } from "./hex";

export interface DerivedKeys {
  encKeyHex: string; // Kunci 256-bit khusus Enkripsi AES-256-GCM
  macKeyHex: string; // Kunci 256-bit khusus Integritas HMAC-SHA256
}

/**
 * Menurunkan sepasang sub-kunci kriptografi independen dari satu Master Key 256-bit rahasia pasien.
 * Menggunakan W3C Web Crypto API HKDF (RFC 5869) dengan SHA-256 dan validasi heksadesimal ketat.
 *
 * @param masterKeyHex Kunci induk 256-bit (tepat 64 karakter heksadesimal valid)
 * @param patientId Identitas domain pemisah konteks (wajib tidak kosong)
 * @param saltHex Salt heksadesimal opsional (minimal 16 byte bila disertakan)
 */
export async function deriveSubKeysHKDF(
  masterKeyHex: string,
  patientId: string,
  saltHex?: string
): Promise<DerivedKeys> {
  if (typeof patientId !== "string" || patientId.trim().length === 0) {
    throw new Error("Konteks domain HKDF (patientId) wajib diisi dan tidak boleh kosong.");
  }

  const encoder = new TextEncoder();
  const rawMasterKey = hexToBuf(masterKeyHex, {
    exactBytes: 32,
    label: "Master Key HKDF 256-bit",
  });
  const saltBuf =
    saltHex !== undefined
      ? hexToBuf(saltHex, { minBytes: 16, label: "Salt HKDF" })
      : encoder.encode("ResilioHealth-HKDF-Salt-v0.2");

  // 1. Import Master Key sebagai IKM (Input Keying Material) dengan extractable: false
  const baseKey = await crypto.subtle.importKey(
    "raw",
    rawMasterKey as BufferSource,
    "HKDF",
    false,
    ["deriveKey", "deriveBits"]
  );

  const normalizedContext = patientId.trim();

  // 2. Derive Kunci Enkripsi AES-GCM (Info: "resilio-ehr-aes-encryption:<context>")
  const encBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: saltBuf as BufferSource,
      info: encoder.encode(`resilio-ehr-aes-encryption:${normalizedContext}`) as BufferSource,
    },
    baseKey,
    256
  );

  // 3. Derive Kunci Integritas HMAC (Info: "resilio-ehr-hmac-integrity:<context>")
  const macBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: saltBuf as BufferSource,
      info: encoder.encode(`resilio-ehr-hmac-integrity:${normalizedContext}`) as BufferSource,
    },
    baseKey,
    256
  );

  return {
    encKeyHex: bufToHex(encBits),
    macKeyHex: bufToHex(macBits),
  };
}
