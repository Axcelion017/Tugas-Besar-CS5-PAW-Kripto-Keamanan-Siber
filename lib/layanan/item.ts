import "server-only";

import crypto from "node:crypto";
import type { FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { boleh, cakupanItem, type Pengguna } from "@/lib/otorisasi";

export interface InputBuatItem {
  id?: string;
  kodeFaskes?: string;
  nama: string;
  tipe?: FaskesType;
  alamat: string;
  kota: string;
  kontak: string;
  spesialisasiList?: string[];
  kategoriPenyakit?: string[];
}

export async function daftarItemMilik(p: Pengguna) {
  return prisma.faskes.findMany({
    where: cakupanItem(p),
    orderBy: { createdAt: "desc" },
    include: {
      pemilik: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    },
  });
}

export async function ambilItemMilik(p: Pengguna, id: string) {
  return prisma.faskes.findFirst({
    where: {
      id,
      ...cakupanItem(p),
    },
    select: {
      id: true,
      kodeFaskes: true,
      nama: true,
      tipe: true,
      alamat: true,
      kota: true,
      kontak: true,
      status: true,
      pemilikId: true,
      createdAt: true,
    },
  });
}

export async function hapusItemMilik(p: Pengguna, id: string) {
  return prisma.faskes.deleteMany({
    where: {
      id,
      ...cakupanItem(p),
    },
  });
}

export async function buatItemMilik(p: Pengguna, data: InputBuatItem) {
  if (!boleh(p, "item:buat")) {
    throw new Error("Tidak memiliki izin untuk membuat item.");
  }

  const suffix = crypto.randomUUID().slice(0, 8).toUpperCase();
  const id = data.id?.trim() || `FAS-${suffix}`;
  const kodeFaskes = data.kodeFaskes?.trim() || `FK-${suffix}`;

  return prisma.faskes.create({
    data: {
      id,
      kodeFaskes,
      nama: data.nama.trim(),
      tipe: data.tipe ?? "KLINIK_PRATAMA",
      alamat: data.alamat.trim(),
      kota: data.kota.trim(),
      kontak: data.kontak.trim(),
      spesialisasiList: data.spesialisasiList ?? [],
      kategoriPenyakit: data.kategoriPenyakit ?? [],
      pemilikId: p.id,
    },
  });
}
