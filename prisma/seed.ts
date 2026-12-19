// prisma/seed.ts
// Skrip Seeder Idempoten (menggunakan UPSERT) untuk JagaMedis HIS
// Sesuai prinsip praktikum Modul 6: aman dijalankan berulang kali tanpa memicu Unique Constraint Violation

import "dotenv/config";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db/prisma-client";
import {
  UserRole,
  FamilyRelation,
  GrantEntityType,
  TriaseLevel,
  ImageType,
  SigningKeyStatus,
} from "@prisma/client";
import {
  MOCK_FASKES,
  MOCK_DOCTORS,
  MOCK_PATIENTS,
  MOCK_APPOINTMENTS,
  MOCK_ENCRYPTED_RECORDS,
  MOCK_ACCESS_GRANTS,
} from "../lib/db/mockData";
import { DEMO_USERS } from "./fixtures/demo-users";
import {
  CanonicalSoapPayload,
  encryptMedicalAttachment,
  encryptMedicalRecordPayload,
} from "../features/medical-records/crypto-service";
import {
  ED25519_ALGORITHM,
  buildMedicalRecordCanonicalPayload,
  buildReferralCanonicalPayload,
  generateEd25519KeyPair,
  isValidHex,
  signEd25519,
  unwrapPrivateKeyWithKek,
  wrapPrivateKeyWithKek,
} from "../lib/crypto";

function resolveSeedKekHex(): string {
  const rawEnv = process.env.SIGNING_KEY_WRAP_SECRET?.trim();
  if (rawEnv) {
    return isValidHex(rawEnv, 64)
      ? rawEnv.toLowerCase()
      : createHash("sha256").update(rawEnv, "utf8").digest("hex");
  }
  const fallback = process.env.BETTER_AUTH_SECRET?.trim();
  if (fallback) {
    return createHash("sha256")
      .update(`jagamedis-kek-fallback:${fallback}`, "utf8")
      .digest("hex");
  }
  return createHash("sha256")
    .update("jagamedis-local-dev-kek-do-not-use-in-production", "utf8")
    .digest("hex");
}

async function main() {
  console.log("🚀 Memulai proses database seeding idempoten JagaMedis...");

  // 1. SEED PENGGUNA INDUK (USERS) & KREDENSIAL BETTER AUTH (ACCOUNTS)
  console.log("-> Seeding Users & Better Auth Credential Accounts...");
  async function upsertCredentialAccount(userId: string, passwordHash: string) {
    const accountRowId = `acc-cred-${userId}`;
    await prisma.account.upsert({
      where: { id: accountRowId },
      update: {
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      },
      create: {
        id: accountRowId,
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      },
    });
  }

  for (const user of DEMO_USERS) {
    const role: UserRole =
      user.role === "doctor"
        ? UserRole.nakes
        : user.role === "patient"
        ? UserRole.pasien
        : (user.role as UserRole);

    const realHash = await bcrypt.hash(user.password, 10);
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        username: user.username,
        email: user.email,
        emailVerified: true,
        passwordHash: realHash,
        role,
        status: "VERIFIED",
      },
      create: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        emailVerified: true,
        passwordHash: realHash,
        role,
        status: "VERIFIED",
      },
    });
    await upsertCredentialAccount(user.id, realHash);
  }

  // Akun tambahan untuk dokter lain (DOC-02, DOC-03, DOC-04)
  const defaultDocHash = await bcrypt.hash("doctor123", 10);
  for (const doc of MOCK_DOCTORS) {
    if (doc.id === "DOC-01") continue;
    const username = doc.id.toLowerCase();
    await prisma.user.upsert({
      where: { id: doc.id },
      update: {
        name: doc.name,
        username,
        email: `${username}@resilio.id`,
        emailVerified: true,
        passwordHash: defaultDocHash,
        role: UserRole.nakes,
        status: "VERIFIED",
      },
      create: {
        id: doc.id,
        name: doc.name,
        username,
        email: `${username}@resilio.id`,
        emailVerified: true,
        passwordHash: defaultDocHash,
        role: UserRole.nakes,
        status: "VERIFIED",
      },
    });
    await upsertCredentialAccount(doc.id, defaultDocHash);
  }

  // Akun tambahan untuk pasien lain (P-102, P-103)
  const defaultPatientHash = await bcrypt.hash("patient123", 10);
  for (const p of MOCK_PATIENTS) {
    if (p.id === "P-101") continue;
    const username = p.id.toLowerCase();
    await prisma.user.upsert({
      where: { id: p.id },
      update: {
        name: p.name,
        username,
        email: `${username}@patient.resilio.id`,
        emailVerified: true,
        passwordHash: defaultPatientHash,
        role: UserRole.pasien,
        status: "VERIFIED",
      },
      create: {
        id: p.id,
        name: p.name,
        username,
        email: `${username}@patient.resilio.id`,
        emailVerified: true,
        passwordHash: defaultPatientHash,
        role: UserRole.pasien,
        status: "VERIFIED",
      },
    });
    await upsertCredentialAccount(p.id, defaultPatientHash);
  }

  // 2. SEED FASILITAS PELAYANAN KESEHATAN (FASKES)
  console.log("-> Seeding Master Faskes...");
  for (const faskes of MOCK_FASKES) {
    const tipeMap: Record<string, "RUMAH_SAKIT" | "KLINIK_PRATAMA" | "PUSKESMAS"> = {
      "Rumah Sakit": "RUMAH_SAKIT",
      "Klinik Pratama": "KLINIK_PRATAMA",
      Puskesmas: "PUSKESMAS",
    };

    await prisma.faskes.upsert({
      where: { id: faskes.id },
      update: {
        nama: faskes.nama,
        kodeFaskes: faskes.kodeFaskes,
        alamat: faskes.alamat,
        kota: faskes.kota,
        kontak: faskes.kontak,
        spesialisasiList: faskes.spesialisasiList,
        kategoriPenyakit: faskes.kategoriPenyakit,
        status: faskes.status,
      },
      create: {
        id: faskes.id,
        kodeFaskes: faskes.kodeFaskes,
        nama: faskes.nama,
        tipe: tipeMap[faskes.tipe] || "RUMAH_SAKIT",
        alamat: faskes.alamat,
        kota: faskes.kota,
        kontak: faskes.kontak,
        spesialisasiList: faskes.spesialisasiList,
        kategoriPenyakit: faskes.kategoriPenyakit,
        status: faskes.status,
      },
    });
  }

  // 3. SEED DOKTER DPJP (DOCTORS)
  console.log("-> Seeding Doctors...");
  for (const doc of MOCK_DOCTORS) {
    await prisma.doctor.upsert({
      where: { id: doc.id },
      update: {
        name: doc.name,
        strNumber: doc.strNumber,
        sipNumber: doc.sipNumber,
        specialty: doc.specialty,
        faskesId: doc.faskesId,
        kuotaHarian: doc.kuotaHarian,
        fotoProfilUrl: doc.fotoProfilUrl,
        isActive: doc.accessStatus === "ACTIVE",
      },
      create: {
        id: doc.id,
        userId: doc.id,
        faskesId: doc.faskesId,
        name: doc.name,
        strNumber: doc.strNumber,
        sipNumber: doc.sipNumber,
        specialty: doc.specialty,
        kuotaHarian: doc.kuotaHarian,
        fotoProfilUrl: doc.fotoProfilUrl,
        isActive: doc.accessStatus === "ACTIVE",
      },
    });
  }

  // 3b. SEED KUNCI TANDA TANGAN DIGITAL DOKTER ED25519 (DOCTOR_SIGNING_KEYS)
  console.log("-> Seeding Doctor Ed25519 Signing Keys (Key Wrapping HKDF+AES-256-GCM)...");
  const seedKekHex = resolveSeedKekHex();
  const doctorSigningKeyMap = new Map<string, { keyId: string; privateKeyPem: string }>();
  for (const doc of MOCK_DOCTORS) {
    const existingActive = await prisma.doctorSigningKey.findFirst({
      where: { doctorId: doc.id, status: SigningKeyStatus.ACTIVE },
      orderBy: { version: "desc" },
    });

    if (existingActive) {
      try {
        const unwrappedPem = await unwrapPrivateKeyWithKek(
          existingActive.encryptedPrivateKeyHex,
          existingActive.privateKeyIvHex,
          seedKekHex,
          { doctorId: doc.id, keyId: existingActive.id }
        );
        doctorSigningKeyMap.set(doc.id, {
          keyId: existingActive.id,
          privateKeyPem: unwrappedPem,
        });
        continue;
      } catch {
        // Jika KEK berubah di lingkungan lokal, rotasi kunci lama dan terbitkan v+1
      }
    }

    const keyId = `DSK-${doc.id.replace(/[^A-Za-z0-9]/g, "")}-V1`;
    const pair = await generateEd25519KeyPair();
    const wrapped = await wrapPrivateKeyWithKek(pair.privateKeyPem, seedKekHex, {
      doctorId: doc.id,
      keyId,
    });

    await prisma.doctorSigningKey.upsert({
      where: { id: keyId },
      update: {
        publicKeyPem: pair.publicKeyPem,
        fingerprintSha256: pair.fingerprintSha256,
        encryptedPrivateKeyHex: wrapped.encryptedPrivateKeyHex,
        privateKeyIvHex: wrapped.privateKeyIvHex,
        status: SigningKeyStatus.ACTIVE,
        version: 1,
      },
      create: {
        id: keyId,
        doctorId: doc.id,
        algorithm: ED25519_ALGORITHM,
        publicKeyPem: pair.publicKeyPem,
        fingerprintSha256: pair.fingerprintSha256,
        encryptedPrivateKeyHex: wrapped.encryptedPrivateKeyHex,
        privateKeyIvHex: wrapped.privateKeyIvHex,
        status: SigningKeyStatus.ACTIVE,
        version: 1,
      },
    });
    doctorSigningKeyMap.set(doc.id, { keyId, privateKeyPem: pair.privateKeyPem });
  }

  // 4. SEED PROFIL STAF ADMISI & TRIASE (STAFF_MEMBERS)
  console.log("-> Seeding Staff Members...");
  const susterMaya = DEMO_USERS.find((u) => u.id === "STF-01")!;
  await prisma.staffMember.upsert({
    where: { id: susterMaya.id },
    update: {
      name: susterMaya.name,
      nip: "199308152020122005",
      posisi: susterMaya.posisiStaf || "Perawat Triase",
      faskesId: "FAS-01",
    },
    create: {
      id: susterMaya.id,
      userId: susterMaya.id,
      faskesId: "FAS-01",
      name: susterMaya.name,
      nip: "199308152020122005",
      posisi: susterMaya.posisiStaf || "Perawat Triase",
    },
  });

  // 5. SEED PROFIL PASIEN (PATIENTS)
  console.log("-> Seeding Patients...");
  for (const patient of MOCK_PATIENTS) {
    await prisma.patient.upsert({
      where: { id: patient.id },
      update: {
        name: patient.name,
        nik: patient.nik,
        bloodType: patient.bloodType,
        mrn: patient.mrn,
        allergies: patient.allergies,
        emergencyContactName: patient.emergencyContact.name,
        emergencyContactRelation: patient.emergencyContact.relation,
        emergencyContactPhone: patient.emergencyContact.phone,
        encryptionKeyHex: patient.encryptionKeyHex,
      },
      create: {
        id: patient.id,
        userId: patient.id,
        nik: patient.nik,
        name: patient.name,
        birthDate: new Date("1980-04-23"),
        gender: patient.gender,
        bloodType: patient.bloodType,
        mrn: patient.mrn,
        allergies: patient.allergies,
        emergencyContactName: patient.emergencyContact.name,
        emergencyContactRelation: patient.emergencyContact.relation,
        emergencyContactPhone: patient.emergencyContact.phone,
        encryptionKeyHex: patient.encryptionKeyHex,
      },
    });

    // Anggota keluarga (Family Proxy)
    if (patient.familyMembers) {
      const relMap: Record<string, FamilyRelation> = {
        Anak: FamilyRelation.Anak,
        "Orang Tua": FamilyRelation.Orang_Tua,
        Pasangan: FamilyRelation.Pasangan,
      };

      for (const fam of patient.familyMembers) {
        const relation = relMap[fam.relation] || FamilyRelation.Anak;
        await prisma.familyMember.upsert({
          where: { id: fam.id },
          update: {
            name: fam.name,
            nik: fam.nik,
            relation,
          },
          create: {
            id: fam.id,
            patientId: patient.id,
            nik: fam.nik,
            name: fam.name,
            relation,
            birthDate: new Date("2016-08-10"),
          },
        });
      }
    }
  }

  // 6. SEED ANTREAN KUNJUNGAN (APPOINTMENTS) & TRIASE
  console.log("-> Seeding Appointments & Triage Assessments...");
  const nowSeed = new Date();
  const todaySeedIso = `${nowSeed.getFullYear()}-${String(nowSeed.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(nowSeed.getDate()).padStart(2, "0")}`;
  const tomorrowSeed = new Date(nowSeed);
  tomorrowSeed.setDate(nowSeed.getDate() + 1);
  const tomorrowSeedIso = `${tomorrowSeed.getFullYear()}-${String(
    tomorrowSeed.getMonth() + 1
  ).padStart(2, "0")}-${String(tomorrowSeed.getDate()).padStart(2, "0")}`;

  for (const apt of MOCK_APPOINTMENTS) {
    // Sinkronkan tanggal demo relatif terhadap hari ini agar Jadwal Hari Ini & Jadwal Mingguan selalu konsisten
    const dynamicDateIso = apt.tanggal === "2026-10-16" ? tomorrowSeedIso : todaySeedIso;
    const dynamicDate = new Date(`${dynamicDateIso}T00:00:00.000Z`);

    await prisma.appointment.upsert({
      where: { id: apt.id },
      update: {
        tanggal: dynamicDate,
        jam: apt.jam,
        status: apt.status,
        keluhanAwal: apt.keluhanAwal,
        consentActive: apt.consentActive,
        consentPin: apt.consentPin,
      },
      create: {
        id: apt.id,
        patientId: apt.pasienId,
        faskesId: apt.faskesId,
        doctorId: apt.dokterId,
        dpjpId: apt.dpjpId,
        tanggal: dynamicDate,
        jam: apt.jam,
        poli: apt.poli,
        keluhanAwal: apt.keluhanAwal,
        consentActive: apt.consentActive,
        consentPin: apt.consentPin,
        status: apt.status,
      },
    });

    if (apt.triaseVitals && apt.triaseLevel) {
      const triaseMap: Record<string, TriaseLevel> = {
        HIJAU: TriaseLevel.HIJAU,
        KUNING: TriaseLevel.KUNING,
        MERAH: TriaseLevel.MERAH,
      };

      await prisma.triageAssessment.upsert({
        where: { appointmentId: apt.id },
        update: {
          systolic: apt.triaseVitals.systolic,
          diastolic: apt.triaseVitals.diastolic,
          heartRate: apt.triaseVitals.heartRate,
          temperature: apt.triaseVitals.temperature,
          respiratoryRate: apt.triaseVitals.respiratoryRate,
          spo2: apt.triaseVitals.spo2,
          triaseLevel: triaseMap[apt.triaseLevel] || TriaseLevel.HIJAU,
        },
        create: {
          id: `TRG-${apt.id.slice(-4)}`,
          appointmentId: apt.id,
          staffId: "STF-01",
          systolic: apt.triaseVitals.systolic,
          diastolic: apt.triaseVitals.diastolic,
          heartRate: apt.triaseVitals.heartRate,
          temperature: apt.triaseVitals.temperature,
          respiratoryRate: apt.triaseVitals.respiratoryRate,
          spo2: apt.triaseVitals.spo2,
          beratBadan: apt.triaseVitals.beratBadan,
          tinggiBadan: apt.triaseVitals.tinggiBadan,
          triaseLevel: triaseMap[apt.triaseLevel] || TriaseLevel.HIJAU,
          catatanPerawat: "Pengkajian triase fisik di loket admisi",
        },
      });
    }
  }

  // 7. SEED REKAM MEDIS ELEKTRONIK TERENKRIPSI (HKDF + AES-256-GCM + AAD + HMAC-SHA256)
  console.log("-> Seeding Encrypted Medical Records (HKDF + AES-256-GCM + AAD + HMAC)...");
  for (const record of MOCK_ENCRYPTED_RECORDS) {
    const ownerPatient = MOCK_PATIENTS.find((p) => p.id === record.patientId);
    const masterKey = ownerPatient?.encryptionKeyHex;

    let encryptedPayload = record.encryptedPayload;
    let ivHex = record.ivHex;
    let hmacDigest = record.hmacDigest;

    if (masterKey) {
      let decodedSoap: CanonicalSoapPayload = {
        subjective: `Kunjungan klinis untuk ${record.diagnosisShort}`,
        assessment: { icd10: record.primaryIcd10, desc: record.diagnosisShort },
        plan: { resep: [], tindakan: "Evaluasi klinis berkala" },
      };

      try {
        if (/^[0-9a-fA-F]+$/.test(record.encryptedPayload) && record.encryptedPayload.length % 2 === 0) {
          const text = Buffer.from(record.encryptedPayload, "hex").toString("utf-8").trim();
          if (text.startsWith("{") && text.endsWith("}")) {
            decodedSoap = JSON.parse(text) as CanonicalSoapPayload;
          }
        }
      } catch {
        // gunakan fallback struktur SOAP
      }

      const bundle = await encryptMedicalRecordPayload(decodedSoap, masterKey, {
        patientId: record.patientId,
        recordId: record.recordId,
        version: record.version,
      });
      encryptedPayload = bundle.encryptedPayload;
      ivHex = bundle.ivHex;
      hmacDigest = bundle.hmacDigest;
    }

    const doc01Key = doctorSigningKeyMap.get("DOC-01");
    let signatureHex: string | null = null;
    let signingKeyId: string | null = null;
    let signedAt: Date | null = null;
    let signatureAlgorithm: string | null = null;

    if (doc01Key) {
      const canonical = buildMedicalRecordCanonicalPayload({
        id: record.recordId,
        patientId: record.patientId,
        doctorId: "DOC-01",
        faskesId: record.faskesId,
        primaryIcd10: record.primaryIcd10,
        version: record.version,
        encryptedPayload,
        ivHex,
        hmacDigest,
        parentRecordId: null,
      });
      signatureHex = await signEd25519(canonical, doc01Key.privateKeyPem);
      signingKeyId = doc01Key.keyId;
      signedAt = new Date();
      signatureAlgorithm = ED25519_ALGORITHM;
    }

    await prisma.medicalRecord.upsert({
      where: { id: record.recordId },
      update: {
        primaryIcd10: record.primaryIcd10,
        diagnosisShort: record.diagnosisShort,
        encryptedPayload,
        ivHex,
        hmacDigest,
        version: record.version,
        isBreakGlass: record.isBreakGlass || false,
        signatureHex,
        signingKeyId,
        signedAt,
        signatureAlgorithm,
      },
      create: {
        id: record.recordId,
        patientId: record.patientId,
        doctorId: "DOC-01",
        faskesId: record.faskesId,
        primaryIcd10: record.primaryIcd10,
        diagnosisShort: record.diagnosisShort,
        encryptedPayload,
        ivHex,
        hmacDigest,
        version: record.version,
        isBreakGlass: record.isBreakGlass || false,
        signatureHex,
        signingKeyId,
        signedAt,
        signatureAlgorithm,
      },
    });

    if (record.medicalImages) {
      for (const img of record.medicalImages) {
        let imgBlobHex = img.encryptedBlobHex;
        let imgIvHex = img.ivHex;
        let imgHmacDigest = img.hmacDigest;

        if (masterKey) {
          const rawImgBytes = new TextEncoder().encode(
            `SYNTHETIC_MEDICAL_IMAGE:${img.id}:${img.title}:${img.type}`
          );
          const encImg = await encryptMedicalAttachment(rawImgBytes, masterKey, {
            attachmentId: img.id,
            patientId: record.patientId,
          });
          imgBlobHex = encImg.encryptedBlobHex;
          imgIvHex = encImg.ivHex;
          imgHmacDigest = encImg.hmacDigest;
        }

        await prisma.medicalImage.upsert({
          where: { id: img.id },
          update: {
            title: img.title,
            type: img.type as ImageType,
            encryptedBlobHex: imgBlobHex,
            ivHex: imgIvHex,
            hmacDigest: imgHmacDigest,
            binaryHmac: imgHmacDigest,
            mimeType: img.mimeType,
            notes: img.notes,
          },
          create: {
            id: img.id,
            medicalRecordId: record.recordId,
            title: img.title,
            type: img.type as ImageType,
            encryptedBlobHex: imgBlobHex,
            ivHex: imgIvHex,
            hmacDigest: imgHmacDigest,
            binaryHmac: imgHmacDigest,
            mimeType: img.mimeType,
            notes: img.notes,
          },
        });
      }
    }
  }

  // 8. SEED PERSETUJUAN HAK AKSES PASIEN (ACCESS_GRANTS)
  console.log("-> Seeding Access Grants (UU PDP Consent)...");
  for (const grant of MOCK_ACCESS_GRANTS) {
    const entityType =
      grant.entityType === "DOKTER" ? GrantEntityType.DOKTER : GrantEntityType.FASKES;

    const cleanDateStr = grant.validUntil.replace(" WIB", "").trim();
    const validUntil = new Date(
      cleanDateStr.includes(" ") ? cleanDateStr.replace(" ", "T") + "+07:00" : cleanDateStr
    );

    await prisma.accessGrant.upsert({
      where: { id: grant.id },
      update: {
        scope: grant.scope,
        validUntil,
        isRevoked: grant.isRevoked,
      },
      create: {
        id: grant.id,
        patientId: grant.pasienId,
        entityId: grant.entityId,
        entityName: grant.entityNama,
        entityType,
        scope: grant.scope,
        validUntil,
        isRevoked: grant.isRevoked,
      },
    });
  }

  // 9. SEED SURAT RUJUKAN DIGITAL LINTAS FASKES (REFERRALS) + TANDA TANGAN ED25519
  console.log("-> Seeding Digital Cross-Faskes Referrals (Ed25519 Signed)...");
  const referralValidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const ref1Summary =
    "Hipertensi refrakter dengan dugaan komplikasi kardiomegali, memerlukan evaluasi echocardiography lanjutan.";
  const doc01RefKey = doctorSigningKeyMap.get("DOC-01");
  const ref1Sig = doc01RefKey
    ? await signEd25519(
        buildReferralCanonicalPayload({
          id: "REF-2026-001",
          patientId: "P-101",
          issuedByDoctorId: "DOC-01",
          sourceFaskesId: "FAS-01",
          targetFaskesId: "FAS-02",
          targetSpecialty: "Spesialis Kardiologi",
          urgency: "MENDESAK",
          clinicalSummary: ref1Summary,
          diagnosisIcd10: "I10",
          validUntilIso: referralValidUntil.toISOString(),
        }),
        doc01RefKey.privateKeyPem
      )
    : null;

  await prisma.referral.upsert({
    where: { id: "REF-2026-001" },
    update: {
      status: "ISSUED",
      validUntil: referralValidUntil,
      signatureHex: ref1Sig,
      signingKeyId: doc01RefKey?.keyId ?? null,
      signedAt: ref1Sig ? new Date() : null,
      signatureAlgorithm: ref1Sig ? ED25519_ALGORITHM : null,
    },
    create: {
      id: "REF-2026-001",
      patientId: "P-101",
      issuedByDoctorId: "DOC-01",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      urgency: "MENDESAK",
      clinicalSummary: ref1Summary,
      diagnosisIcd10: "I10",
      status: "ISSUED",
      accessGrantId: "GRANT-01",
      validUntil: referralValidUntil,
      signatureHex: ref1Sig,
      signingKeyId: doc01RefKey?.keyId ?? null,
      signedAt: ref1Sig ? new Date() : null,
      signatureAlgorithm: ref1Sig ? ED25519_ALGORITHM : null,
    },
  });

  const ref2Summary =
    "Rujukan evaluasi lanjutan gangguan metabolik dan penyesuaian terapi antihipertensi tingkat lanjut.";
  const doc02RefKey = doctorSigningKeyMap.get("DOC-02");
  const ref2Sig = doc02RefKey
    ? await signEd25519(
        buildReferralCanonicalPayload({
          id: "REF-2026-002",
          patientId: "P-102",
          issuedByDoctorId: "DOC-02",
          sourceFaskesId: "FAS-02",
          targetFaskesId: "FAS-01",
          targetSpecialty: "Poli Penyakit Dalam",
          urgency: "RUTIN",
          clinicalSummary: ref2Summary,
          diagnosisIcd10: "E11",
          validUntilIso: referralValidUntil.toISOString(),
        }),
        doc02RefKey.privateKeyPem
      )
    : null;

  await prisma.referral.upsert({
    where: { id: "REF-2026-002" },
    update: {
      status: "ACCEPTED",
      validUntil: referralValidUntil,
      signatureHex: ref2Sig,
      signingKeyId: doc02RefKey?.keyId ?? null,
      signedAt: ref2Sig ? new Date() : null,
      signatureAlgorithm: ref2Sig ? ED25519_ALGORITHM : null,
    },
    create: {
      id: "REF-2026-002",
      patientId: "P-102",
      issuedByDoctorId: "DOC-02",
      sourceFaskesId: "FAS-02",
      targetFaskesId: "FAS-01",
      targetSpecialty: "Poli Penyakit Dalam",
      urgency: "RUTIN",
      clinicalSummary: ref2Summary,
      diagnosisIcd10: "E11",
      status: "ACCEPTED",
      validUntil: referralValidUntil,
      signatureHex: ref2Sig,
      signingKeyId: doc02RefKey?.keyId ?? null,
      signedAt: ref2Sig ? new Date() : null,
      signatureAlgorithm: ref2Sig ? ED25519_ALGORITHM : null,
    },
  });

  console.log("Database seeding berhasil diselesaikan secara idempoten 100%!");
}

main()
  .catch((e) => {
    console.error("❌ Terjadi kesalahan saat database seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
