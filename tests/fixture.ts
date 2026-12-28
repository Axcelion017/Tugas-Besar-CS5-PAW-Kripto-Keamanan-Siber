import { AccountStatus, UserRole, type FaskesType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { buatItemMilik, type InputBuatItem } from "@/lib/layanan/item";
import type { Pengguna, Peran } from "@/lib/otorisasi";

export type AkunUji = Pengguna & {
  name: string;
  email: string;
};

function pastikanBasisDataUji(konteks: string): void {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error(`${konteks}: DATABASE_URL tidak terdefinisi.`);
  }

  let dbName = "";
  try {
    dbName = new URL(rawUrl).pathname.replace(/^\//, "");
  } catch {
    throw new Error(`${konteks}: Format DATABASE_URL tidak valid.`);
  }

  if (dbName !== "produk_test" && !dbName.endsWith("_test")) {
    throw new Error(
      `${konteks}: Operasi ditolak karena basis data '${dbName}' wajib 'produk_test' (atau berakhiran '_test').`
    );
  }
}

export async function bersihkanDb(): Promise<void> {
  pastikanBasisDataUji("bersihkanDb");

  // Urutan penghapusan mengikuti ketergantungan FK (onDelete: Restrict) dari anak ke induk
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
}

export async function buatAkunUji(opsi: {
  nama: string;
  emailPrefix: string;
  peran?: Peran;
  username?: string;
}): Promise<AkunUji> {
  pastikanBasisDataUji("buatAkunUji");

  const sandi = process.env.SANDI_UJI?.trim();
  if (!sandi) {
    throw new Error("buatAkunUji: Variabel SANDI_UJI belum dikonfigurasi pada .env.test.");
  }

  const peran: Peran = opsi.peran ?? "PENGGUNA";
  const email = `${opsi.emailPrefix.toLowerCase()}@uji.local`;

  const res = await auth.api.signUpEmail({
    body: {
      name: opsi.nama,
      email,
      password: sandi,
    },
  });

  if (!res?.user?.id) {
    throw new Error(`buatAkunUji: Gagal mendaftarkan akun uji ${email} melalui Better Auth.`);
  }

  const roleDb = peran === "ADMIN" ? UserRole.admin : UserRole.pasien;
  await prisma.user.update({
    where: { id: res.user.id },
    data: {
      role: roleDb,
      status: AccountStatus.VERIFIED,
      emailVerified: true,
      username: opsi.username ?? opsi.emailPrefix.toLowerCase(),
    },
  });

  return {
    id: res.user.id,
    name: opsi.nama,
    email,
    peran,
  };
}

export async function buatItemUji(
  pemilik: Pengguna,
  overrides: Partial<InputBuatItem> & { tipe?: FaskesType } = {}
) {
  pastikanBasisDataUji("buatItemUji");

  return buatItemMilik(pemilik, {
    nama: overrides.nama ?? "Klinik Uji Integrasi",
    tipe: overrides.tipe ?? "KLINIK_PRATAMA",
    alamat: overrides.alamat ?? "Jl. Pengujian Integrasi No. 12",
    kota: overrides.kota ?? "Yogyakarta",
    kontak: overrides.kontak ?? "0274-550100",
    id: overrides.id,
    kodeFaskes: overrides.kodeFaskes,
    spesialisasiList: overrides.spesialisasiList,
    kategoriPenyakit: overrides.kategoriPenyakit,
  });
}
