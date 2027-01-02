// prisma/seed-prod.ts
// Skrip Bootstrap Database Produksi Bersih (KEP-07 — Opsi P1, Final Project v1.0)
// - NOL password hardcode di kode sumber (wajib dari environment variable).
// - Default: HANYA membuat 1 akun Admin Bootstrap + Master Faskes awal (tanpa pasien/RME/demo sampah).
// - Opsional: set SEED_UAT_ACCOUNTS=true & UAT_TEST_PASSWORD (>=12 karakter) untuk membuat 3 akun uji sintetis
//   (pasien_uji, nakes_uji, staf_uji) bagi penilaian dosen Moodle & uji SUS tanpa data pribadi nyata.

import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  AccountStatus,
  FaskesStatus,
  FaskesType,
  SigningKeyStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "../lib/db/prisma-client";
import { MOCK_FASKES } from "./fixtures/seed-master";
import {
  ED25519_ALGORITHM,
  generateEd25519KeyPair,
  isValidHex,
  wrapPrivateKeyWithKek,
} from "../lib/crypto";

const MIN_PROD_PASSWORD_LENGTH = 12;

function requireStrongEnvPassword(envName: string): string {
  const val = process.env[envName]?.trim();
  if (!val || val.length < MIN_PROD_PASSWORD_LENGTH) {
    throw new Error(
      `[seed-prod] Variabel '${envName}' wajib diisi minimal ${MIN_PROD_PASSWORD_LENGTH} karakter (nol password hardcode).`
    );
  }
  return val;
}

function resolveProdKekHex(): string {
  const raw = process.env.SIGNING_KEY_WRAP_SECRET?.trim();
  if (!raw) {
    throw new Error(
      "[seed-prod] Variabel 'SIGNING_KEY_WRAP_SECRET' (64 karakter hex) wajib diatur sebelum bootstrap kunci Ed25519."
    );
  }
  return isValidHex(raw, 64)
    ? raw.toLowerCase()
    : createHash("sha256").update(raw, "utf8").digest("hex");
}

function mapFaskesType(tipe: string): FaskesType {
  if (tipe === "Klinik Pratama") return FaskesType.KLINIK_PRATAMA;
  if (tipe === "Puskesmas") return FaskesType.PUSKESMAS;
  return FaskesType.RUMAH_SAKIT;
}

async function upsertUserWithCredential(params: {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  passwordHash: string;
}) {
  await prisma.user.upsert({
    where: { id: params.id },
    update: {
      name: params.name,
      username: params.username,
      email: params.email,
      emailVerified: true,
      passwordHash: params.passwordHash,
      role: params.role,
      status: AccountStatus.VERIFIED,
    },
    create: {
      id: params.id,
      name: params.name,
      username: params.username,
      email: params.email,
      emailVerified: true,
      passwordHash: params.passwordHash,
      role: params.role,
      status: AccountStatus.VERIFIED,
    },
  });

  const accountId = `acc-cred-${params.id}`;
  await prisma.account.upsert({
    where: { id: accountId },
    update: {
      accountId: params.id,
      providerId: "credential",
      userId: params.id,
      password: params.passwordHash,
    },
    create: {
      id: accountId,
      accountId: params.id,
      providerId: "credential",
      userId: params.id,
      password: params.passwordHash,
    },
  });
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("[seed-prod] Variabel DATABASE_URL wajib diatur.");
  }

  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (!adminEmail || !adminEmail.includes("@")) {
    throw new Error(
      "[seed-prod] Variabel 'ADMIN_BOOTSTRAP_EMAIL' wajib diisi email admin yang valid."
    );
  }
  const adminPassword = requireStrongEnvPassword("ADMIN_BOOTSTRAP_PASSWORD");
  const adminName =
    process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Administrator Regulator JagaMedis";
  const adminUsername =
    process.env.ADMIN_BOOTSTRAP_USERNAME?.trim().toLowerCase() || "admin_regulator";

  console.log("[seed-prod] Memulai bootstrap database produksi bersih JagaMedis v1.0...");

  // 1. Akun Admin Bootstrap tunggal (idempoten, password 100% dari env)
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const adminUserId = "ADM-PROD-01";
  await upsertUserWithCredential({
    id: adminUserId,
    name: adminName,
    username: adminUsername,
    email: adminEmail,
    role: UserRole.admin,
    passwordHash: adminHash,
  });
  console.log(`[seed-prod] Admin bootstrap siap: ${adminUsername} (${adminEmail}).`);

  // 2. Master Faskes awal (default aktif; matikan dengan SEED_MASTER_FASKES=false bila ingin 100% kosong)
  const shouldSeedFaskes = process.env.SEED_MASTER_FASKES !== "false";
  if (shouldSeedFaskes) {
    for (const f of MOCK_FASKES) {
      await prisma.faskes.upsert({
        where: { id: f.id },
        update: {
          nama: f.nama,
          tipe: mapFaskesType(f.tipe),
          alamat: f.alamat,
          kota: f.kota,
          kontak: f.kontak,
          spesialisasiList: f.spesialisasiList,
          kategoriPenyakit: f.kategoriPenyakit,
          status: FaskesStatus.ACTIVE,
          pemilikId: adminUserId,
        },
        create: {
          id: f.id,
          kodeFaskes: f.kodeFaskes,
          nama: f.nama,
          tipe: mapFaskesType(f.tipe),
          alamat: f.alamat,
          kota: f.kota,
          kontak: f.kontak,
          spesialisasiList: f.spesialisasiList,
          kategoriPenyakit: f.kategoriPenyakit,
          status: FaskesStatus.ACTIVE,
          pemilikId: adminUserId,
        },
      });
    }
    console.log(`[seed-prod] ${MOCK_FASKES.length} master faskes awal tersinkronisasi (ACTIVE).`);
  }

  // 3. Opsional: Akun Uji Sintetis untuk Penilaian Dosen / SUS (hanya bila SEED_UAT_ACCOUNTS=true)
  if (process.env.SEED_UAT_ACCOUNTS === "true") {
    const uatPassword = requireStrongEnvPassword("UAT_TEST_PASSWORD");
    const kekHex = resolveProdKekHex();
    const uatHash = await bcrypt.hash(uatPassword, 10);

    // 3a. Pasien Uji Sintetis (tanpa data pribadi nyata, kunci enkripsi CSPRNG acak)
    await upsertUserWithCredential({
      id: "UAT-PAT-01",
      name: "Pasien Uji Sintetis",
      username: "pasien_uji",
      email: "pasien.uji@jagamedis.test",
      role: UserRole.pasien,
      passwordHash: uatHash,
    });
    await prisma.patient.upsert({
      where: { id: "UAT-PAT-01" },
      update: { name: "Pasien Uji Sintetis" },
      create: {
        id: "UAT-PAT-01",
        userId: "UAT-PAT-01",
        nik: "3404000000000001",
        mrn: "MRN-UAT-0001",
        name: "Pasien Uji Sintetis",
        birthDate: new Date("1995-01-15"),
        gender: "L",
        bloodType: "O+",
        allergies: ["Penicillin"],
        emergencyContactName: "Kontak Darurat Uji",
        emergencyContactRelation: "Keluarga",
        emergencyContactPhone: "080000000001",
        encryptionKeyHex: randomBytes(32).toString("hex"),
      },
    });

    // 3b. Dokter Uji Sintetis + Pasangan Kunci Ed25519 terbungkus KEK
    await upsertUserWithCredential({
      id: "UAT-DOC-01",
      name: "dr. Uji Klinis, Sp.PD",
      username: "nakes_uji",
      email: "nakes.uji@jagamedis.test",
      role: UserRole.nakes,
      passwordHash: uatHash,
    });
    await prisma.doctor.upsert({
      where: { id: "UAT-DOC-01" },
      update: { name: "dr. Uji Klinis, Sp.PD", isActive: true },
      create: {
        id: "UAT-DOC-01",
        userId: "UAT-DOC-01",
        faskesId: MOCK_FASKES[0].id,
        name: "dr. Uji Klinis, Sp.PD",
        strNumber: "STR-UAT-2026-0001",
        sipNumber: "SIP-UAT-2026-0001",
        specialty: "Spesialis Penyakit Dalam",
        kuotaHarian: 20,
        isActive: true,
      },
    });

    const existingActiveKey = await prisma.doctorSigningKey.findFirst({
      where: { doctorId: "UAT-DOC-01", status: SigningKeyStatus.ACTIVE },
      select: { id: true },
    });
    if (!existingActiveKey) {
      const keyId = "DSK-UAT-DOC01-V1";
      const pair = await generateEd25519KeyPair();
      const wrapped = await wrapPrivateKeyWithKek(pair.privateKeyPem, kekHex, {
        doctorId: "UAT-DOC-01",
        keyId,
      });
      await prisma.doctorSigningKey.create({
        data: {
          id: keyId,
          doctorId: "UAT-DOC-01",
          version: 1,
          algorithm: ED25519_ALGORITHM,
          publicKeyPem: pair.publicKeyPem,
          encryptedPrivateKeyHex: wrapped.encryptedPrivateKeyHex,
          privateKeyIvHex: wrapped.privateKeyIvHex,
          fingerprintSha256: pair.fingerprintSha256,
          status: SigningKeyStatus.ACTIVE,
        },
      });
    }

    // 3c. Staf Admisi & Triase Uji Sintetis
    await upsertUserWithCredential({
      id: "UAT-STF-01",
      name: "Perawat Uji Triase",
      username: "staf_uji",
      email: "staf.uji@jagamedis.test",
      role: UserRole.staf,
      passwordHash: uatHash,
    });
    await prisma.staffMember.upsert({
      where: { id: "UAT-STF-01" },
      update: { name: "Perawat Uji Triase" },
      create: {
        id: "UAT-STF-01",
        userId: "UAT-STF-01",
        faskesId: MOCK_FASKES[0].id,
        name: "Perawat Uji Triase",
        nip: "NIP-UAT-2026-0001",
        posisi: "Perawat Triase & Admisi",
      },
    });

    console.log(
      "[seed-prod] 3 akun UAT sintetis siap: pasien_uji, nakes_uji (+ kunci Ed25519), staf_uji."
    );
  } else {
    console.log(
      "[seed-prod] SEED_UAT_ACCOUNTS tidak aktif — database bersih tanpa akun demo/UAT tambahan."
    );
  }

  console.log("[seed-prod] Bootstrap database produksi selesai secara idempoten.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[seed-prod] GAGAL:", err instanceof Error ? err.message : err);
    await prisma.$disconnect();
    process.exit(1);
  });
