// lib/crypto/key-wrapping.ts
// Pembungkusan kunci privat Ed25519 at-rest menggunakan HKDF-SHA256 + AES-256-GCM + AAD

import { decryptAES, encryptAES } from "./aes-text";
import { deriveSubKeysHKDF } from "./hkdf";
import { decodePem, PKCS8_FOOTER, PKCS8_HEADER } from "./pem";

export interface KeyWrapContext {
  doctorId: string;
  keyId: string;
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
 * Membungkus (encrypt-at-rest) kunci privat PKCS#8 Ed25519 dengan Key Encryption Key (KEK)
 * menggunakan HKDF-SHA256 + AES-256-GCM + 96-bit CSPRNG IV + AAD terikat identitas dokter & kunci.
 */
export async function wrapPrivateKeyWithKek(
  privateKeyPem: string,
  kekHex: string,
  context: KeyWrapContext
): Promise<{ encryptedPrivateKeyHex: string; privateKeyIvHex: string }> {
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
  decodePem(pem, PKCS8_HEADER, PKCS8_FOOTER, "Kunci privat Ed25519 terdekripsi");
  return pem;
}
