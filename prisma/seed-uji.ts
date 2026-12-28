import bcrypt from "bcryptjs";
import { AccountStatus, FaskesStatus, FaskesType, UserRole } from "@prisma/client";
import { prisma } from "../lib/db/prisma-client";

function pastikanBasisDataUji(): string {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error("seed-uji: DATABASE_URL tidak terdefinisi.");
  }

  let dbName = "";
  try {
    dbName = new URL(rawUrl).pathname.replace(/^\//, "");
  } catch {
    throw new Error("seed-uji: Format DATABASE_URL tidak valid.");
  }

  if (dbName !== "produk_test" && !dbName.endsWith("_test")) {
    throw new Error(
      `seed-uji menolak berjalan: basis data '${dbName}' wajib 'produk_test' (atau berakhiran '_test').`
    );
  }

  return dbName;
}

async function upsertAkun(params: {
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
  const dbName = pastikanBasisDataUji();
  const sandi = process.env.SANDI_UJI?.trim();
  if (!sandi) {
    throw new Error("seed-uji: Variabel SANDI_UJI belum diisi pada .env.test.");
  }

  const passwordHash = await bcrypt.hash(sandi, 10);

  // Bersihkan sisa data integrasi/E2E sebelumnya pada basis data produk_test agar idempoten
  await prisma.securityAuditLog.deleteMany();
  await prisma.medicalImage.deleteMany();
  await prisma.medicalRecord.deleteMany();
  await prisma.triageAssessment.deleteMany();
  await prisma.accessGrant.deleteMany();
  await prisma.activeEncounter.deleteMany();
  await prisma.referral.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.doctorSigningKey.deleteMany();
  await prisma.kycSubmission.deleteMany();
  await prisma.kydSubmission.deleteMany();
  await prisma.troubleTicket.deleteMany();
  await prisma.familyMember.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.staffMember.deleteMany();
  await prisma.faskes.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();

  await upsertAkun({
    id: "usr-uji-pengguna1",
    name: "Pengguna Satu Uji",
    username: "pengguna1",
    email: "pengguna1@uji.local",
    role: UserRole.pasien,
    passwordHash,
  });

  await upsertAkun({
    id: "usr-uji-pengguna2",
    name: "Pengguna Dua Uji",
    username: "pengguna2",
    email: "pengguna2@uji.local",
    role: UserRole.pasien,
    passwordHash,
  });

  await upsertAkun({
    id: "usr-uji-admin",
    name: "Admin Uji",
    username: "admin_uji",
    email: "admin@uji.local",
    role: UserRole.admin,
    passwordHash,
  });

  // Profil pasien minimal untuk pengguna1 dan pengguna2 agar portal /pasien berjalan utuh
  await prisma.patient.upsert({
    where: { id: "PAT-UJI-01" },
    update: {
      userId: "usr-uji-pengguna1",
      name: "Pengguna Satu Uji",
    },
    create: {
      id: "PAT-UJI-01",
      userId: "usr-uji-pengguna1",
      nik: "3404010101900001",
      mrn: "RM-UJI-9001",
      name: "Pengguna Satu Uji",
      birthDate: new Date("1990-01-01"),
      gender: "L",
      bloodType: "O+",
      allergies: [],
      emergencyContactName: "Kontak Darurat Satu",
      emergencyContactRelation: "Keluarga",
      emergencyContactPhone: "081200000001",
      encryptionKeyHex:
        "1111111111111111111111111111111111111111111111111111111111111111",
    },
  });

  await prisma.patient.upsert({
    where: { id: "PAT-UJI-02" },
    update: {
      userId: "usr-uji-pengguna2",
      name: "Pengguna Dua Uji",
    },
    create: {
      id: "PAT-UJI-02",
      userId: "usr-uji-pengguna2",
      nik: "3404010202920002",
      mrn: "RM-UJI-9002",
      name: "Pengguna Dua Uji",
      birthDate: new Date("1992-02-02"),
      gender: "P",
      bloodType: "A+",
      allergies: [],
      emergencyContactName: "Kontak Darurat Dua",
      emergencyContactRelation: "Keluarga",
      emergencyContactPhone: "081200000002",
      encryptionKeyHex:
        "2222222222222222222222222222222222222222222222222222222222222222",
    },
  });

  // Item 9001 milik pengguna1 & Item 9002 milik pengguna2 (ID bertipe string Faskes)
  await prisma.faskes.upsert({
    where: { id: "FAS-9001" },
    update: {
      kodeFaskes: "FK-9001",
      nama: "Klinik Uji Pengguna Satu",
      tipe: FaskesType.KLINIK_PRATAMA,
      alamat: "Jl. Pengujian E2E No. 1, Sleman",
      kota: "Yogyakarta",
      kontak: "0274-900100",
      status: FaskesStatus.ACTIVE,
      pemilikId: "usr-uji-pengguna1",
    },
    create: {
      id: "FAS-9001",
      kodeFaskes: "FK-9001",
      nama: "Klinik Uji Pengguna Satu",
      tipe: FaskesType.KLINIK_PRATAMA,
      alamat: "Jl. Pengujian E2E No. 1, Sleman",
      kota: "Yogyakarta",
      kontak: "0274-900100",
      spesialisasiList: ["Umum"],
      kategoriPenyakit: ["ISPA"],
      status: FaskesStatus.ACTIVE,
      pemilikId: "usr-uji-pengguna1",
    },
  });

  await prisma.faskes.upsert({
    where: { id: "FAS-9002" },
    update: {
      kodeFaskes: "FK-9002",
      nama: "Klinik Rahasia Pengguna Dua",
      tipe: FaskesType.PUSKESMAS,
      alamat: "Jl. Pengujian E2E No. 2, Bantul",
      kota: "Yogyakarta",
      kontak: "0274-900200",
      status: FaskesStatus.ACTIVE,
      pemilikId: "usr-uji-pengguna2",
    },
    create: {
      id: "FAS-9002",
      kodeFaskes: "FK-9002",
      nama: "Klinik Rahasia Pengguna Dua",
      tipe: FaskesType.PUSKESMAS,
      alamat: "Jl. Pengujian E2E No. 2, Bantul",
      kota: "Yogyakarta",
      kontak: "0274-900200",
      spesialisasiList: ["Umum"],
      kategoriPenyakit: ["Hipertensi"],
      status: FaskesStatus.ACTIVE,
      pemilikId: "usr-uji-pengguna2",
    },
  });

  console.log(
    `OK: Seed basis data uji '${dbName}' selesai (3 akun uji + FAS-9001 & FAS-9002).`
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("GAGAL menjalankan prisma/seed-uji.ts:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
