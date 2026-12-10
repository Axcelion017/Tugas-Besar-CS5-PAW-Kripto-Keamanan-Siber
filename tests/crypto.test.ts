import { describe, test, expect, vi } from "vitest";
import {
  encryptAES,
  decryptAES,
  encryptBinaryAttachment,
  verifyBinaryAttachmentHMAC,
  decryptBinaryAttachment,
} from "../lib/crypto/aes";
import { generateHMAC, verifyHMAC } from "../lib/crypto/hmac";
import { deriveSubKeysHKDF } from "../lib/crypto/hkdf";
import {
  decryptMedicalRecordPayload,
  encryptMedicalAttachment,
  decryptMedicalAttachment,
  encryptMedicalRecordPayload,
} from "../features/medical-records/crypto-service";

describe("Resilio-Health Cryptographic & AEAD Tests (Rubrik Kriptografi 052357 Revisi Final)", () => {
  // Kunci CSPRNG heksadesimal 256-bit (32 bytes = 64 karakter hex) yang valid
  const masterKeyHex = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
  const wrongKeyHex = "f9e8d7c6b5a403928172635445362718f9e8d7c6b5a403928172635445362718";

  const payload = JSON.stringify({
    patientId: "P-101",
    diagnosis: "Hipertensi Primer Derajat 1",
    prescription: "Amlodipine 5mg",
  });

  // AAD (Additional Authenticated Data) untuk mengikat konteks identitas pasien
  const aad = "PATIENT:P-101|FASKES:FAS-01|YEAR:2026";

  // K1 & K2: Uji Positif AEAD AES-256-GCM
  test("1. Positif: Enkripsi & Dekripsi AES-256-GCM dengan AAD terikat berhasil", async () => {
    const { ciphertext, iv } = await encryptAES(payload, masterKeyHex, aad);
    expect(ciphertext).toBeDefined();
    expect(iv).toBeDefined();
    expect(iv.length).toBe(24); // 12 bytes = 24 karakter hex

    const decrypted = await decryptAES(ciphertext, iv, masterKeyHex, aad);
    expect(decrypted).toBe(payload);
  });

  // K1 & K2: Uji Positif Integritas HMAC-SHA256
  test("2. Positif: Verifikasi Keutuhan HMAC-SHA256 data utuh lolos", async () => {
    const hmac = await generateHMAC(payload, masterKeyHex);
    expect(hmac).toBeDefined();
    expect(hmac.length).toBe(64); // SHA-256 = 32 bytes = 64 karakter hex

    const isMatch = await verifyHMAC(payload, hmac, masterKeyHex);
    expect(isMatch).toBe(true);
  });

  // K3: Uji Pemisahan Kunci per Tujuan via HKDF (RFC 5869)
  test("3. Positif (K3 100%): Pemisahan Kunci Independen per Tujuan melalui HKDF (RFC 5869)", async () => {
    const { encKeyHex, macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, "P-101");

    expect(encKeyHex).toBeDefined();
    expect(macKeyHex).toBeDefined();
    expect(encKeyHex.length).toBe(64);
    expect(macKeyHex.length).toBe(64);
    // Kunci enkripsi dan kunci MAC terbukti independen dan tidak sama (Key Separation)
    expect(encKeyHex).not.toBe(macKeyHex);
    expect(encKeyHex).not.toBe(masterKeyHex);

    // Kunci enkripsi turunan berhasil mengenkripsi data
    const { ciphertext, iv } = await encryptAES(payload, encKeyHex, aad);
    const decrypted = await decryptAES(ciphertext, iv, encKeyHex, aad);
    expect(decrypted).toBe(payload);

    // Kunci MAC turunan berhasil mengesahkan tanda tangan integritas
    const hmac = await generateHMAC(payload, macKeyHex);
    expect(await verifyHMAC(payload, hmac, macKeyHex)).toBe(true);
  });

  // K4: Uji Negatif Modifikasi Data & Tag GCM
  test("4. Negatif (K4): Data atau Tag GCM yang dimodifikasi ditolak keras tanpa efek samping (Fail-Closed)", async () => {
    // 4.1 Uji HMAC Tamper
    const hmac = await generateHMAC(payload, masterKeyHex);
    const tamperedPayload = payload + " [MODIFIED]";
    const isHmacMatch = await verifyHMAC(tamperedPayload, hmac, masterKeyHex);
    expect(isHmacMatch).toBe(false);

    // 4.2 Uji GCM Tag Authentication Failure saat ciphertext dimodifikasi 1 byte
    const { ciphertext, iv } = await encryptAES(payload, masterKeyHex, aad);
    const tamperedCiphertext =
      ciphertext.substring(0, ciphertext.length - 2) +
      (ciphertext.slice(-2) === "00" ? "ff" : "00");

    await expect(decryptAES(tamperedCiphertext, iv, masterKeyHex, aad)).rejects.toThrow();
  });

  // K4: Uji Negatif Kunci Salah
  test("5. Negatif (K4): Dekripsi dengan Kunci yang Salah ditolak keras (Fail-Closed)", async () => {
    const { ciphertext, iv } = await encryptAES(payload, masterKeyHex, aad);

    // Mencoba mendekripsi dengan kunci salah wajib melempar exception dan menolak output
    await expect(decryptAES(ciphertext, iv, wrongKeyHex, aad)).rejects.toThrow();
  });

  // K4: Uji Negatif IV Salah / Korup
  test("6. Negatif (K4 100%): IV / Nonce yang rusak atau salah menggagalkan dekripsi GCM", async () => {
    const { ciphertext } = await encryptAES(payload, masterKeyHex, aad);
    const corruptedIV = "000000000000000000000000"; // 12 bytes nol

    await expect(decryptAES(ciphertext, corruptedIV, masterKeyHex, aad)).rejects.toThrow();
  });

  // K4: Uji Negatif AAD Mismatch (Konteks Pasien Salah)
  test("7. Negatif (K4 100%): AAD tidak cocok (percobaan pengalihan ke pasien lain) ditolak", async () => {
    const { ciphertext, iv } = await encryptAES(payload, masterKeyHex, aad);
    const wrongAad = "PATIENT:P-999|FASKES:FAS-UNKNOWN|YEAR:2026";

    // Tag autentikasi GCM memverifikasi AAD; jika AAD berbeda, dekripsi wajib ditolak
    await expect(decryptAES(ciphertext, iv, masterKeyHex, wrongAad)).rejects.toThrow();
  });

  // K2 & Spec: Uji Enkripsi Citra Biner Medis (Rontgen / USG / MRI)
  test("8. Positif: Enkripsi dan Dekripsi Biner Citra Medis Rontgen (ArrayBuffer) + Integritas HMAC", async () => {
    // Simulasi buffer biner gambar Rontgen Thorax (256 bytes)
    const rawImageBytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) rawImageBytes[i] = (i * 7) % 256;
    const rawBuffer = rawImageBytes.buffer;

    const { ciphertextBuffer, ivHex, binaryHmac } = await encryptBinaryAttachment(
      rawBuffer,
      masterKeyHex,
      "ATTACHMENT:XRAY-001|PATIENT:P-101"
    );

    expect(ciphertextBuffer).toBeDefined();
    expect(ciphertextBuffer.byteLength).toBeGreaterThan(256); // 256 bytes + 16 bytes GCM tag
    expect(ivHex.length).toBe(24);
    expect(binaryHmac.length).toBe(64);

    // Dekripsi kembali biner gambar
    const decryptedBuffer = await decryptBinaryAttachment(
      ciphertextBuffer,
      ivHex,
      masterKeyHex,
      "ATTACHMENT:XRAY-001|PATIENT:P-101"
    );

    const decryptedBytes = new Uint8Array(decryptedBuffer);
    expect(decryptedBytes.length).toBe(256);
    expect(Array.from(decryptedBytes)).toEqual(Array.from(rawImageBytes));
  });

  // Feedback Tugas 1 & 2 Kriptografi: Validasi input heksadesimal ketat (Fail-Closed, nol koersi NaN -> 0x00)
  test("9. Negatif (Hex Ketat): Menolak input non-hex, panjang ganjil, awalan 0x, spasi, & panjang kunci/IV salah", async () => {
    const nonHex64 = "z".repeat(64);
    const oddHex = "abc";
    const prefixedKey = "0x" + masterKeyHex.slice(2);
    const paddedKey = " " + masterKeyHex + " ";
    const shortKey = "ab".repeat(30); // 30 byte (bukan 32 byte)
    const shortIv = "11".repeat(10); // 10 byte (bukan 12 byte)

    await expect(encryptAES(payload, nonHex64, aad)).rejects.toThrow();
    await expect(encryptAES(payload, oddHex, aad)).rejects.toThrow();
    await expect(encryptAES(payload, prefixedKey, aad)).rejects.toThrow();
    await expect(encryptAES(payload, paddedKey, aad)).rejects.toThrow();
    await expect(encryptAES(payload, shortKey, aad)).rejects.toThrow();

    await expect(generateHMAC(payload, nonHex64)).rejects.toThrow();
    await expect(generateHMAC(payload, shortKey)).rejects.toThrow();
    await expect(deriveSubKeysHKDF(nonHex64, "P-101")).rejects.toThrow();
    await expect(deriveSubKeysHKDF(masterKeyHex, "   ")).rejects.toThrow();

    const { ciphertext, iv } = await encryptAES(payload, masterKeyHex, aad);
    await expect(decryptAES(ciphertext, shortIv, masterKeyHex, aad)).rejects.toThrow();
    await expect(decryptAES("aabbcc", iv, masterKeyHex, aad)).rejects.toThrow(); // < 16-byte GCM tag
    await expect(decryptAES("zz".repeat(32), iv, masterKeyHex, aad)).rejects.toThrow();

    const validMac = await generateHMAC(payload, masterKeyHex);
    expect(await verifyHMAC(payload, nonHex64, masterKeyHex)).toBe(false);
    expect(await verifyHMAC(payload, " " + validMac, masterKeyHex)).toBe(false);
    expect(await verifyHMAC(payload, validMac, nonHex64)).toBe(false);
    expect(await verifyHMAC(payload, validMac, shortKey)).toBe(false);
  });

  // Feedback Tugas 1 & 2 Kriptografi: Memastikan verifikasi HMAC mengeksekusi Web Crypto crypto.subtle.verify
  test("10. Positif (Web Crypto HMAC): verifyHMAC & verifyBinaryAttachmentHMAC memanggil crypto.subtle.verify('HMAC', ...)", async () => {
    const verifySpy = vi.spyOn(crypto.subtle, "verify");
    try {
      const { macKeyHex } = await deriveSubKeysHKDF(masterKeyHex, "P-101");
      const tag = await generateHMAC(payload, macKeyHex);
      expect(await verifyHMAC(payload, tag, macKeyHex)).toBe(true);
      expect(verifySpy).toHaveBeenCalled();
      expect(verifySpy.mock.calls.some((call) => call[0] === "HMAC")).toBe(true);

      const rawBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
      const encBin = await encryptBinaryAttachment(rawBytes, masterKeyHex, "ATTACHMENT:A1|PATIENT:P-101", "P-101");
      expect(
        await verifyBinaryAttachmentHMAC(
          encBin.ciphertextBuffer,
          encBin.binaryHmac,
          masterKeyHex,
          "ATTACHMENT:A1|PATIENT:P-101",
          "P-101"
        )
      ).toBe(true);
    } finally {
      verifySpy.mockRestore();
    }
  });

  // Feedback Tugas 2 Kriptografi: Pemisahan kunci HKDF konsisten (tanpa fallback key-reuse master key)
  test("11. Negatif (Key Separation Konsisten): Rekam medis yang dienkripsi tanpa HKDF (key-reuse masterKey) ditolak Fail-Closed", async () => {
    const ctx = { patientId: "P-101", recordId: "REC-LEGACY-TEST", version: 1 };
    const soap = {
      subjective: "Uji penolakan key-reuse tanpa pemisahan kunci HKDF.",
      assessment: { icd10: "I10", desc: "Hipertensi" },
    };

    // Enkripsi tidak sah memakai masterKey mentah secara ganda (tanpa HKDF)
    const rawEnc = await encryptAES(JSON.stringify(soap), masterKeyHex);
    const rawHmac = await generateHMAC(rawEnc.ciphertext, masterKeyHex);
    const legacyAttempt = await decryptMedicalRecordPayload(
      {
        encryptedPayload: rawEnc.ciphertext,
        ivHex: rawEnc.iv,
        hmacDigest: rawHmac,
      },
      masterKeyHex,
      ctx
    );
    expect(legacyAttempt.ok).toBe(false);
    if (!legacyAttempt.ok) {
      expect(legacyAttempt.errorCode).toBe("HMAC_MISMATCH");
    }

    // Jalur sah HKDF-separated pada RME & lampiran biner berhasil penuh
    const validBundle = await encryptMedicalRecordPayload(soap, masterKeyHex, ctx);
    const okDec = await decryptMedicalRecordPayload(validBundle, masterKeyHex, ctx);
    expect(okDec.ok).toBe(true);
    if (okDec.ok) expect(okDec.mode).toBe("hkdf-aead");

    const sampleImg = new TextEncoder().encode("XRAY-BINARY-PAYLOAD");
    const encImg = await encryptMedicalAttachment(sampleImg, masterKeyHex, {
      attachmentId: "IMG-01",
      patientId: "P-101",
    });
    const decImg = await decryptMedicalAttachment(encImg, masterKeyHex, {
      attachmentId: "IMG-01",
      patientId: "P-101",
    });
    expect(new TextDecoder().decode(decImg)).toBe("XRAY-BINARY-PAYLOAD");
  });
});
