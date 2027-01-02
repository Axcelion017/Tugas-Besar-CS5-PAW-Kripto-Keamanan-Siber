import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildMedicalRecordCanonicalPayload,
  buildReferralCanonicalPayload,
  bufToHex,
  decryptAES,
  deriveSubKeysHKDF,
  encryptAES,
  generateEd25519KeyPair,
  hexToBuf,
  signEd25519,
  unwrapPrivateKeyWithKek,
  verifyEd25519,
  wrapPrivateKeyWithKek,
} from "@/lib/crypto";
import {
  decryptMedicalRecordPayload,
  encryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";

function randomKeyHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bufToHex(bytes);
}

function flipBitInHex(hex: string, byteIndex: number, bitMask = 0x01): string {
  const bytes = hexToBuf(hex);
  bytes[byteIndex] = bytes[byteIndex] ^ bitMask;
  return bufToHex(bytes);
}

function walkTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts")) {
      results.push(full);
    }
  }
  return results;
}

describe("Evaluasi Kriptografi Lanjutan v1.0 — Uji Kritis (CRIT-01..06), Bit-Flip Sweep, & Audit Statis", () => {
  test("CRIT-01 (Sapuan Bit AEAD AES-256-GCM): 100% deteksi bit-flip pada seluruh tag GCM, ciphertext, & IV 96-bit", async () => {
    const masterKeyHex = randomKeyHex(32);
    const { encKeyHex } = await deriveSubKeysHKDF(masterKeyHex, "P-SWEEP-01");
    const aad = "PATIENT:P-SWEEP-01|RECORD:REC-SWEEP-01|V:1";
    const plaintext = JSON.stringify({
      subjective: "Nyeri dada atipikal menjalar ke bahu kiri sejak 2 jam.",
      objective: { bp: "155/95", hr: 96, spo2: 97 },
      assessment: { icd10: "I10", desc: "Hipertensi Esensial" },
      plan: "EKG serial, Amlodipine 10mg, observasi IGD.",
    });

    const { ciphertext, iv } = await encryptAES(plaintext, encKeyHex, aad);
    const cipherBytes = hexToBuf(ciphertext);
    expect(cipherBytes.length).toBeGreaterThan(32);

    // 1. Sapuan bit pada setiap byte dari 16-byte GCM authentication tag (akhir ciphertext)
    let rejectedTagFlips = 0;
    const tagStart = cipherBytes.length - 16;
    for (let i = tagStart; i < cipherBytes.length; i++) {
      const tampered = flipBitInHex(ciphertext, i, 0x01);
      await expect(decryptAES(tampered, iv, encKeyHex, aad)).rejects.toThrow();
      rejectedTagFlips++;
    }
    expect(rejectedTagFlips).toBe(16);

    // 2. Sapuan bit representatif pada awal, tengah, dan akhir body ciphertext (12 posisi)
    const bodyLen = tagStart;
    const samplePositions = Array.from({ length: 12 }, (_, idx) =>
      Math.min(bodyLen - 1, Math.floor((idx * bodyLen) / 12))
    );
    for (const pos of samplePositions) {
      const tampered = flipBitInHex(ciphertext, pos, 0x80);
      await expect(decryptAES(tampered, iv, encKeyHex, aad)).rejects.toThrow();
    }

    // 3. Sapuan bit pada seluruh 12 byte IV 96-bit
    for (let i = 0; i < 12; i++) {
      const tamperedIv = flipBitInHex(iv, i, 0x04);
      await expect(decryptAES(ciphertext, tamperedIv, encKeyHex, aad)).rejects.toThrow();
    }

    // 4. Pastikan ciphertext asli tetap dapat didekripsi utuh
    expect(await decryptAES(ciphertext, iv, encKeyHex, aad)).toBe(plaintext);
  });

  test("CRIT-02 (Sapuan Bit Ed25519 & Payload Kanonikal): 100% penolakan bit-flip pada 64-byte signature & mutasi field klinis", async () => {
    const pair = await generateEd25519KeyPair();
    const rmeInput = {
      id: "REC-CRIT-02",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      primaryIcd10: "I10",
      version: 1,
      encryptedPayload: randomKeyHex(48),
      ivHex: randomKeyHex(12),
      hmacDigest: randomKeyHex(32),
      parentRecordId: null,
    };
    const canonical = buildMedicalRecordCanonicalPayload(rmeInput);
    const sigHex = await signEd25519(canonical, pair.privateKeyPem);
    expect(await verifyEd25519(canonical, sigHex, pair.publicKeyPem)).toBe(true);

    // Sapuan bit di seluruh 64 byte tanda tangan Ed25519 (setiap byte diuji 1 bit-flip)
    let rejectedSigFlips = 0;
    for (let byteIdx = 0; byteIdx < 64; byteIdx++) {
      const tamperedSig = flipBitInHex(sigHex, byteIdx, byteIdx % 2 === 0 ? 0x01 : 0x80);
      const ok = await verifyEd25519(canonical, tamperedSig, pair.publicKeyPem);
      expect(ok).toBe(false);
      rejectedSigFlips++;
    }
    expect(rejectedSigFlips).toBe(64);

    // Mutasi tiap field kritis pada payload kanonikal RME & Rujukan wajib gagal verifikasi
    const mutatedPayloads = [
      buildMedicalRecordCanonicalPayload({ ...rmeInput, patientId: "P-102" }),
      buildMedicalRecordCanonicalPayload({ ...rmeInput, doctorId: "DOC-02" }),
      buildMedicalRecordCanonicalPayload({ ...rmeInput, faskesId: "FAS-02" }),
      buildMedicalRecordCanonicalPayload({ ...rmeInput, primaryIcd10: "I11" }),
      buildMedicalRecordCanonicalPayload({ ...rmeInput, version: 2 }),
      buildReferralCanonicalPayload({
        id: "REC-CRIT-02",
        patientId: "P-101",
        issuedByDoctorId: "DOC-01",
        sourceFaskesId: "FAS-01",
        targetFaskesId: "FAS-02",
        targetSpecialty: "Kardiologi",
        urgency: "MENDESAK",
        clinicalSummary: "Cross-domain test",
        diagnosisIcd10: "I10",
        validUntilIso: "2026-12-31T00:00:00.000Z",
      }),
    ];
    for (const mutated of mutatedPayloads) {
      expect(await verifyEd25519(mutated, sigHex, pair.publicKeyPem)).toBe(false);
    }
  });

  test("CRIT-03 (Anti-IV Reuse & IND-CPA): 100 enkripsi beruntun menghasilkan 100 IV 96-bit dan 100 ciphertext unik", async () => {
    const keyHex = randomKeyHex(32);
    const plaintext = "DATA-KLINIS-IDENTIK-UJI-ENTROPI";
    const aad = "PATIENT:P-101|RECORD:REC-ENTROPI|V:1";

    const ivSet = new Set<string>();
    const ctSet = new Set<string>();

    for (let i = 0; i < 100; i++) {
      const { iv, ciphertext } = await encryptAES(plaintext, keyHex, aad);
      expect(iv.length).toBe(24);
      ivSet.add(iv);
      ctSet.add(ciphertext);
    }

    expect(ivSet.size).toBe(100);
    expect(ctSet.size).toBe(100);
  });

  test("CRIT-04 (Isolasi Domain HKDF-SHA256 — RFC 5869): Pemisahan kunci deterministik & 0 kolisi pada 20 konteks pasien", async () => {
    const sharedMasterKey = randomKeyHex(32);
    const allDerived = new Set<string>();

    for (let i = 1; i <= 20; i++) {
      const patientId = `P-ISO-${String(i).padStart(3, "0")}`;
      const derivedA = await deriveSubKeysHKDF(sharedMasterKey, patientId);
      const derivedB = await deriveSubKeysHKDF(sharedMasterKey, patientId);

      // Deterministik untuk pasangan (IKM, info) yang sama
      expect(derivedA.encKeyHex).toBe(derivedB.encKeyHex);
      expect(derivedA.macKeyHex).toBe(derivedB.macKeyHex);

      // Tidak pernah sama dengan master key atau antar encKey/macKey
      expect(derivedA.encKeyHex).not.toBe(sharedMasterKey);
      expect(derivedA.macKeyHex).not.toBe(sharedMasterKey);
      expect(derivedA.encKeyHex).not.toBe(derivedA.macKeyHex);

      allDerived.add(derivedA.encKeyHex);
      allDerived.add(derivedA.macKeyHex);
    }

    // 20 pasien x 2 sub-kunci (enc + mac) = 40 kunci unik tanpa kolisi
    expect(allDerived.size).toBe(40);
  });

  test("CRIT-05 (Key Wrapping HKDF+AES-256-GCM+AAD & End-to-End RME Bundle): Sapuan bit pada kunci privat terbungkus & bundle RME ditolak Fail-Closed", async () => {
    const kekHex = randomKeyHex(32);
    const pair = await generateEd25519KeyPair();
    const wrapCtx = { doctorId: "DOC-01", keyId: "DSK-EVAL-V1" };

    const wrapped = await wrapPrivateKeyWithKek(pair.privateKeyPem, kekHex, wrapCtx);
    expect(wrapped.encryptedPrivateKeyHex).not.toContain("PRIVATE KEY");

    // Sapuan bit di awal, tengah, dan tag akhir kunci privat terbungkus
    const wrappedBytes = hexToBuf(wrapped.encryptedPrivateKeyHex);
    for (const pos of [0, Math.floor(wrappedBytes.length / 2), wrappedBytes.length - 1]) {
      const corrupted = flipBitInHex(wrapped.encryptedPrivateKeyHex, pos, 0x01);
      await expect(
        unwrapPrivateKeyWithKek(corrupted, wrapped.privateKeyIvHex, kekHex, wrapCtx)
      ).rejects.toThrow();
    }

    // Mutasi keyId AAD ditolak
    await expect(
      unwrapPrivateKeyWithKek(wrapped.encryptedPrivateKeyHex, wrapped.privateKeyIvHex, kekHex, {
        doctorId: "DOC-01",
        keyId: "DSK-EVAL-V2",
      })
    ).rejects.toThrow();

    // Verifikasi end-to-end bundle RME (encryptMedicalRecordPayload -> bit-flip HMAC -> Fail-Closed)
    const patientMasterKey = randomKeyHex(32);
    const rmeCtx = { patientId: "P-101", recordId: "REC-E2E-01", version: 1 };
    const bundle = await encryptMedicalRecordPayload(
      { subjective: "Kontrol rutin", assessment: { icd10: "I10", desc: "Hipertensi" } },
      patientMasterKey,
      rmeCtx
    );
    const flippedHmac = flipBitInHex(bundle.hmacDigest, 0, 0x01);
    const badRes = await decryptMedicalRecordPayload(
      { ...bundle, hmacDigest: flippedHmac },
      patientMasterKey,
      rmeCtx
    );
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.errorCode).toBe("HMAC_MISMATCH");
    }
  });

  test("CRIT-06 (Analisis Statis Higiene Kriptografi): Nol Math.random(), nol pembanding === pada HMAC, nol algoritma usang, & nol kunci privat hardcode", () => {
    const root = process.cwd();
    const cryptoFiles = [
      ...walkTsFiles(path.join(root, "lib", "crypto")),
      ...walkTsFiles(path.join(root, "features", "keys")),
    ];
    expect(cryptoFiles.length).toBeGreaterThanOrEqual(10);

    for (const file of cryptoFiles) {
      const src = fs.readFileSync(file, "utf-8");
      const rel = path.relative(root, file);

      expect(src, `Math.random() terlarang di ${rel}`).not.toMatch(/\bMath\.random\s*\(/);
      expect(src, `Algoritma lemah terlarang di ${rel}`).not.toMatch(
        /createHash\s*\(\s*["'](?:md5|sha1)["']\s*\)|AES-ECB|DES-EDE|legacy-aes/i
      );
      expect(src, `Kunci privat PEM hardcode terlarang di ${rel}`).not.toContain(
        "-----BEGIN RSA PRIVATE KEY-----"
      );
    }

    // Pastikan HMAC diverifikasi secara constant-time via Web Crypto crypto.subtle.verify
    const hmacSrc = fs.readFileSync(path.join(root, "lib", "crypto", "hmac.ts"), "utf-8");
    expect(hmacSrc).toContain('crypto.subtle.verify("HMAC"');
    expect(hmacSrc).not.toMatch(/expectedHmac\s*===\s*providedHmac/);

    const aesBinSrc = fs.readFileSync(path.join(root, "lib", "crypto", "aes-binary.ts"), "utf-8");
    expect(aesBinSrc).toContain("verifyHMACBytes(");
  });
});
