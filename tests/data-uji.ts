import { AccountStatus, FaskesStatus, FaskesType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SesiPengguna } from "@/lib/dal";

export const A: SesiPengguna = {
  id: "auth-uji-mod10-a",
  name: "Pengguna A Uji",
  email: "a@contoh.test",
  peran: "PENGGUNA",
  hisRole: "pasien",
};

export const B: SesiPengguna = {
  id: "auth-uji-mod10-b",
  name: "Pengguna B Uji",
  email: "b@contoh.test",
  peran: "PENGGUNA",
  hisRole: "pasien",
};

export const ADMIN: SesiPengguna = {
  id: "auth-uji-mod10-admin",
  name: "Admin Uji",
  email: "admin@contoh.test",
  peran: "ADMIN",
  hisRole: "admin",
};

export const ITEM_A_ID = "FAS-MOD10-A1";

function pastikanDatabaseUji() {
  if (!process.env.DATABASE_URL?.includes("produk_test")) {
    throw new Error(
      `SAFETY ABORT: Pengujian wajib memakai basis data produk_test, bukan ${process.env.DATABASE_URL}`
    );
  }
}

export async function buatDataUji() {
  pastikanDatabaseUji();

  await prisma.faskes.deleteMany({
    where: {
      OR: [
        { id: ITEM_A_ID },
        { pemilik: { email: { endsWith: "@contoh.test" } } },
      ],
    },
  });

  await prisma.session.deleteMany({
    where: { user: { email: { endsWith: "@contoh.test" } } },
  });

  await prisma.account.deleteMany({
    where: { user: { email: { endsWith: "@contoh.test" } } },
  });

  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });

  await prisma.user.createMany({
    data: [
      {
        id: A.id,
        name: A.name,
        username: "mod10_user_a",
        email: A.email,
        role: UserRole.pasien,
        status: AccountStatus.VERIFIED,
      },
      {
        id: B.id,
        name: B.name,
        username: "mod10_user_b",
        email: B.email,
        role: UserRole.pasien,
        status: AccountStatus.VERIFIED,
      },
      {
        id: ADMIN.id,
        name: ADMIN.name,
        username: "mod10_admin",
        email: ADMIN.email,
        role: UserRole.admin,
        status: AccountStatus.VERIFIED,
      },
    ],
  });

  const itemMilikA = await prisma.faskes.create({
    data: {
      id: ITEM_A_ID,
      kodeFaskes: "FK-MOD10-A1",
      nama: "Klinik Uji Milik Pengguna A",
      tipe: FaskesType.KLINIK_PRATAMA,
      alamat: "Jl. Pengujian Otorisasi No. 10, Sleman",
      kota: "Yogyakarta",
      kontak: "0274-101010",
      spesialisasiList: ["Umum"],
      kategoriPenyakit: ["ISPA"],
      status: FaskesStatus.ACTIVE,
      pemilikId: A.id,
    },
  });

  return { itemMilikA };
}
