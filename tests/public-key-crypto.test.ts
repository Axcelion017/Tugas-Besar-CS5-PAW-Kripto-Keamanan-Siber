import { describe, expect, test } from "vitest";
import {
  ED25519_ALGORITHM,
  ED25519_SIGNATURE_HEX_LENGTH,
  buildMedicalRecordCanonicalPayload,
  buildReferralCanonicalPayload,
  computePublicKeyFingerprint,
  formatFingerprintShort,
  generateEd25519KeyPair,
  isValidHex,
  signEd25519,
  unwrapPrivateKeyWithKek,
  verifyEd25519,
  wrapPrivateKeyWithKek,
} from "@/lib/crypto";
import { evaluateSigningKeyLifecycle } from "@/features/keys/key-policy";

const SAMPLE_KEK_HEX =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00";
const WRONG_KEK_HEX =
  "ffeeddccbbaa9988776655443322110099887766554433221100aabbccddeeff";

describe("Kriptografi Tugas 3 — Tanda Tangan Digital Ed25519 & Siklus Hidup Kunci (A3 & B4)", () => {
  test("A3-1 (Positif): Pembangkitan kunci Ed25519, penandatanganan RME kanonikal, & verifikasi sah", async () => {
    const pair = await generateEd25519KeyPair();
    expect(pair.algorithm).toBe(ED25519_ALGORITHM);
    expect(pair.publicKeyPem).toContain("-----BEGIN PUBLIC KEY-----");
    expect(pair.privateKeyPem).toContain("-----BEGIN PRIVATE KEY-----");
    expect(isValidHex(pair.fingerprintSha256, 64)).toBe(true);
    expect(await computePublicKeyFingerprint(pair.publicKeyPem)).toBe(pair.fingerprintSha256);
    expect(formatFingerprintShort(pair.fingerprintSha256)).not.toBe("INVALID-FINGERPRINT");

    const canonical = buildMedicalRecordCanonicalPayload({
      id: "REC-2026-SIG01",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      primaryIcd10: "I10",
      version: 1,
      encryptedPayload: "deadbeef00112233445566778899aabbccddeeff00112233445566778899aabb",
      ivHex: "00112233445566778899aabb",
      hmacDigest: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      parentRecordId: null,
    });

    const sigHex = await signEd25519(canonical, pair.privateKeyPem);
    expect(isValidHex(sigHex, ED25519_SIGNATURE_HEX_LENGTH)).toBe(true);

    const verified = await verifyEd25519(canonical, sigHex, pair.publicKeyPem);
    expect(verified).toBe(true);
  });

  test("A3-2 (Negatif — Data Dimodifikasi): Perubahan 1 karakter pada RME atau Rujukan ditolak Fail-Closed", async () => {
    const pair = await generateEd25519KeyPair();
    const originalReferral = buildReferralCanonicalPayload({
      id: "REF-2026-001",
      patientId: "P-101",
      issuedByDoctorId: "DOC-01",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      urgency: "MENDESAK",
      clinicalSummary: "Hipertensi refrakter butuh echocardiography.",
      diagnosisIcd10: "I10",
      validUntilIso: "2026-12-31T00:00:00.000Z",
    });

    const sigHex = await signEd25519(originalReferral, pair.privateKeyPem);
    const tamperedReferral = originalReferral.replace("MENDESAK", "RUTIN");

    expect(await verifyEd25519(originalReferral, sigHex, pair.publicKeyPem)).toBe(true);
    expect(await verifyEd25519(tamperedReferral, sigHex, pair.publicKeyPem)).toBe(false);
  });

  test("A3-3 (Negatif — Kunci Publik Salah): Tanda tangan Dokter A ditolak saat diverifikasi dengan kunci publik Dokter B", async () => {
    const doctorA = await generateEd25519KeyPair();
    const doctorB = await generateEd25519KeyPair();
    const payload = buildMedicalRecordCanonicalPayload({
      id: "REC-2026-SIG02",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      primaryIcd10: "E11",
      version: 1,
      encryptedPayload: "aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899",
      ivHex: "aabbccddeeff001122334455",
      hmacDigest: "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
    });

    const sigA = await signEd25519(payload, doctorA.privateKeyPem);
    expect(await verifyEd25519(payload, sigA, doctorA.publicKeyPem)).toBe(true);
    expect(await verifyEd25519(payload, sigA, doctorB.publicKeyPem)).toBe(false);
  });

  test("A3-4 (Negatif — Tanda Tangan Rusak/Non-Hex): Input hex ilegal, ganjil, pendek, atau bit-flip ditolak tanpa crash", async () => {
    const pair = await generateEd25519KeyPair();
    const payload = "JAGAMEDIS-RME-SIG-V1|ID:REC-99|PATIENT:P-101";
    const validSig = await signEd25519(payload, pair.privateKeyPem);
    const flippedSig =
      (validSig.startsWith("0") ? "1" : "0") + validSig.slice(1);

    expect(await verifyEd25519(payload, flippedSig, pair.publicKeyPem)).toBe(false);
    expect(await verifyEd25519(payload, "zzzz-not-hex", pair.publicKeyPem)).toBe(false);
    expect(await verifyEd25519(payload, validSig.slice(0, 64), pair.publicKeyPem)).toBe(false);
    expect(await verifyEd25519(payload, `0x${validSig}`, pair.publicKeyPem)).toBe(false);
    expect(await verifyEd25519(payload, validSig, "INVALID PEM")).toBe(false);
  });

  test("A3-5 (Positif — Surat Rujukan Lintas Faskes): Penandatanganan & verifikasi Ed25519 dengan domain separator JAGAMEDIS-REF-SIG-V1", async () => {
    const pair = await generateEd25519KeyPair();
    const referralCanonical = buildReferralCanonicalPayload({
      id: "REF-2026-002",
      patientId: "P-101",
      issuedByDoctorId: "DOC-01",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Penyakit Dalam",
      urgency: "RUTIN",
      clinicalSummary: "Evaluasi lanjutan kontrol HbA1c dan penyesuaian terapi insulin.",
      diagnosisIcd10: "E11.9",
      validUntilIso: "2026-12-31T23:59:59.000Z",
    });

    expect(referralCanonical.startsWith("JAGAMEDIS-REF-SIG-V1|")).toBe(true);
    const sigHex = await signEd25519(referralCanonical, pair.privateKeyPem);
    expect(isValidHex(sigHex, ED25519_SIGNATURE_HEX_LENGTH)).toBe(true);
    expect(await verifyEd25519(referralCanonical, sigHex, pair.publicKeyPem)).toBe(true);
  });

  test("A3-6 (Negatif — Cross-Protocol Replay): Tanda tangan domain RME ditolak saat diputar ulang pada domain Rujukan", async () => {
    const pair = await generateEd25519KeyPair();
    const rmePayload = buildMedicalRecordCanonicalPayload({
      id: "DOC-REPLAY-01",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      primaryIcd10: "I10",
      version: 1,
      encryptedPayload: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      ivHex: "00112233445566778899aabb",
      hmacDigest: "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
      parentRecordId: null,
    });
    const refPayload = buildReferralCanonicalPayload({
      id: "DOC-REPLAY-01",
      patientId: "P-101",
      issuedByDoctorId: "DOC-01",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      urgency: "MENDESAK",
      clinicalSummary: "Replay attempt",
      diagnosisIcd10: "I10",
      validUntilIso: "2026-12-31T00:00:00.000Z",
    });

    const rmeSig = await signEd25519(rmePayload, pair.privateKeyPem);
    expect(await verifyEd25519(rmePayload, rmeSig, pair.publicKeyPem)).toBe(true);
    expect(await verifyEd25519(refPayload, rmeSig, pair.publicKeyPem)).toBe(false);
  });

  test("B4-1 (Key Wrapping HKDF + AES-256-GCM + AAD): Buka kunci gagal jika KEK salah atau AAD dokter/keyId diubah", async () => {
    const pair = await generateEd25519KeyPair();
    const ctx = { doctorId: "DOC-01", keyId: "DSK-DOC01-V1" };

    const wrapped = await wrapPrivateKeyWithKek(pair.privateKeyPem, SAMPLE_KEK_HEX, ctx);
    expect(isValidHex(wrapped.privateKeyIvHex, 24)).toBe(true);
    expect(wrapped.encryptedPrivateKeyHex).not.toContain("PRIVATE KEY");

    const unwrapped = await unwrapPrivateKeyWithKek(
      wrapped.encryptedPrivateKeyHex,
      wrapped.privateKeyIvHex,
      SAMPLE_KEK_HEX,
      ctx
    );
    expect(unwrapped).toBe(pair.privateKeyPem);

    // KEK salah -> ditolak Fail-Closed
    await expect(
      unwrapPrivateKeyWithKek(
        wrapped.encryptedPrivateKeyHex,
        wrapped.privateKeyIvHex,
        WRONG_KEK_HEX,
        ctx
      )
    ).rejects.toThrow();

    // AAD doctorId salah (cross-doctor key swap attack) -> ditolak Fail-Closed
    await expect(
      unwrapPrivateKeyWithKek(
        wrapped.encryptedPrivateKeyHex,
        wrapped.privateKeyIvHex,
        SAMPLE_KEK_HEX,
        { doctorId: "DOC-02", keyId: "DSK-DOC01-V1" }
      )
    ).rejects.toThrow();
  });

  test("B4-2 (Rotasi Kunci & Kontinuitas Historis): Dokumen lama sebelum rotasi tetap valid, dokumen baru memakai kunci v2 ACTIVE", async () => {
    const keyV1 = await generateEd25519KeyPair();
    const keyV2 = await generateEd25519KeyPair();
    const createdAtV1 = new Date("2026-10-01T00:00:00.000Z");
    const signedAtOld = new Date("2026-11-15T10:00:00.000Z");
    const rotatedAtV1 = new Date("2026-12-01T00:00:00.000Z");
    const signedAtNew = new Date("2026-12-10T09:00:00.000Z");

    const evalOld = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V1",
        doctorId: "DOC-01",
        status: "ROTATED",
        version: 1,
        fingerprintSha256: keyV1.fingerprintSha256,
        createdAt: createdAtV1,
        rotatedAt: rotatedAtV1,
      },
      signedAtOld
    );
    expect(evalOld.allowed).toBe(true);
    expect(evalOld.status).toBe("VERIFIED_HISTORICAL_ROTATED");

    const evalNew = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V2",
        doctorId: "DOC-01",
        status: "ACTIVE",
        version: 2,
        fingerprintSha256: keyV2.fingerprintSha256,
        createdAt: rotatedAtV1,
      },
      signedAtNew
    );
    expect(evalNew.allowed).toBe(true);
    expect(evalNew.status).toBe("VERIFIED_ACTIVE");
  });

  test("B4-3 (Penolakan Pasca-Rotasi): Tanda tangan yang mengklaim terbit sesudah waktu rotasi kunci lama ditolak", async () => {
    const keyV1 = await generateEd25519KeyPair();
    const evalPostRotation = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V1",
        doctorId: "DOC-01",
        status: "ROTATED",
        version: 1,
        fingerprintSha256: keyV1.fingerprintSha256,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        rotatedAt: new Date("2026-12-01T00:00:00.000Z"),
      },
      new Date("2026-12-05T12:00:00.000Z")
    );

    expect(evalPostRotation.allowed).toBe(false);
    expect(evalPostRotation.status).toBe("REJECTED_POST_ROTATION");
  });

  test("B4-4 (Kompromi & Pencabutan Kunci): Kunci REVOKED ditolak; COMPROMISED menolak pasca-kompromi & menandai historis pra-kompromi", async () => {
    const keyComp = await generateEd25519KeyPair();
    const compromisedAt = new Date("2026-12-10T08:00:00.000Z");

    const evalRevoked = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V1",
        doctorId: "DOC-01",
        status: "REVOKED",
        version: 1,
        fingerprintSha256: keyComp.fingerprintSha256,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        revokedAt: compromisedAt,
        revokeReason: "Dokter pindah tugas ke faskes lain",
      },
      new Date("2026-11-01T00:00:00.000Z")
    );
    expect(evalRevoked.allowed).toBe(false);
    expect(evalRevoked.status).toBe("REJECTED_REVOKED");

    const evalAfterCompromise = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V2",
        doctorId: "DOC-01",
        status: "COMPROMISED",
        version: 2,
        fingerprintSha256: keyComp.fingerprintSha256,
        createdAt: new Date("2026-11-01T00:00:00.000Z"),
        revokedAt: new Date("2026-12-10T09:00:00.000Z"),
        compromisedAt,
        revokeReason: "Dugaan kebocoran sesi stasiun kerja IGD",
      },
      new Date("2026-12-10T08:30:00.000Z")
    );
    expect(evalAfterCompromise.allowed).toBe(false);
    expect(evalAfterCompromise.status).toBe("REJECTED_COMPROMISED");

    const evalBeforeCompromise = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V2",
        doctorId: "DOC-01",
        status: "COMPROMISED",
        version: 2,
        fingerprintSha256: keyComp.fingerprintSha256,
        createdAt: new Date("2026-11-01T00:00:00.000Z"),
        revokedAt: new Date("2026-12-10T09:00:00.000Z"),
        compromisedAt,
        revokeReason: "Dugaan kebocoran sesi stasiun kerja IGD",
      },
      new Date("2026-12-09T14:00:00.000Z")
    );
    expect(evalBeforeCompromise.allowed).toBe(true);
    expect(evalBeforeCompromise.status).toBe("VERIFIED_PRE_COMPROMISE");
  });

  test("B4-5 (Manfaat Fitur Sebelum vs Sesudah): Verifikasi asimetris & status kunci membuktikan non-repudiation yang sebelumnya absen", async () => {
    const doctorA = await generateEd25519KeyPair();
    const impersonatorB = await generateEd25519KeyPair();

    // SEBELUM FITUR (v0.2): Rujukan hanya menyimpan metadata & ringkasan tanpa tanda tangan asimetris dokter.
    // Faskes tujuan tidak dapat membuktikan secara kriptografis siapa penandatangan sebenarnya.
    const legacyUnsignedReferral = {
      id: "REF-LEGACY-01",
      issuedByDoctorId: "DOC-01",
      clinicalSummary: "Rujukan darurat kardiologi",
      signatureHex: null as string | null,
    };
    expect(legacyUnsignedReferral.signatureHex).toBeNull();

    // SESUDAH FITUR (v0.3): Payload kanonikal ditandatangani kunci privat Ed25519 Dokter A + terikat registri e-KYD.
    const canonical = buildReferralCanonicalPayload({
      id: "REF-SIGNED-01",
      patientId: "P-101",
      issuedByDoctorId: "DOC-01",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      urgency: "DARURAT",
      clinicalSummary: "Rujukan darurat kardiologi",
      diagnosisIcd10: "I21",
      validUntilIso: "2026-12-31T00:00:00.000Z",
    });

    const sigDoctorA = await signEd25519(canonical, doctorA.privateKeyPem);
    const forgedSigB = await signEd25519(canonical, impersonatorB.privateKeyPem);

    // 1. Staf RS tujuan memverifikasi terhadap kunci publik e-KYD milik DOC-01:
    //    tanda tangan asli Dokter A sah, sedangkan pemalsuan Dokter B langsung ditolak.
    expect(await verifyEd25519(canonical, sigDoctorA, doctorA.publicKeyPem)).toBe(true);
    expect(await verifyEd25519(canonical, forgedSigB, doctorA.publicKeyPem)).toBe(false);

    // 2. Saat kunci Dokter A berstatus ACTIVE -> diizinkan; setelah dicabut COMPROMISED -> dokumen pasca-insiden ditolak.
    const activeCheck = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V1",
        doctorId: "DOC-01",
        status: "ACTIVE",
        version: 1,
        fingerprintSha256: doctorA.fingerprintSha256,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
      },
      new Date("2026-12-15T10:00:00.000Z")
    );
    expect(activeCheck.allowed).toBe(true);

    const revokedAfterIncident = evaluateSigningKeyLifecycle(
      {
        id: "DSK-DOC01-V1",
        doctorId: "DOC-01",
        status: "COMPROMISED",
        version: 1,
        fingerprintSha256: doctorA.fingerprintSha256,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        compromisedAt: new Date("2026-12-15T09:00:00.000Z"),
        revokedAt: new Date("2026-12-15T10:05:00.000Z"),
      },
      new Date("2026-12-15T10:00:00.000Z")
    );
    expect(revokedAfterIncident.allowed).toBe(false);
    expect(revokedAfterIncident.status).toBe("REJECTED_COMPROMISED");
  });
});
