import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";

export interface FaskesPublikDoctor {
  id: string;
  name: string;
  specialty: string;
  kuotaHarian: number;
}

export interface FaskesPublikItem {
  id: string;
  kodeFaskes: string;
  nama: string;
  tipe: "RUMAH_SAKIT" | "KLINIK_PRATAMA" | "PUSKESMAS";
  alamat: string;
  kota: string;
  kontak: string;
  spesialisasiList: string[];
  kategoriPenyakit: string[];
  status: "ACTIVE" | "QUARANTINED";
  createdAt: string;
  doctors: FaskesPublikDoctor[];
}

export interface DaftarFaskesPublikResult {
  items: FaskesPublikItem[];
  diambilPada: string;
}

/**
 * Fungsi data bersama ter-cache (Next.js 16 Cache Components) untuk direktori publik Faskes.
 * Ditandai dengan tag "faskes" agar dapat direvalidasi secara selektif oleh mutasi API v1.
 */
export async function daftarFaskesPublik(): Promise<DaftarFaskesPublikResult> {
  "use cache";
  cacheLife("hours");
  cacheTag("faskes");

  const rows = await prisma.faskes.findMany({
    orderBy: { id: "asc" },
    include: {
      doctors: {
        select: {
          id: true,
          name: true,
          specialty: true,
          kuotaHarian: true,
        },
        orderBy: { id: "asc" },
      },
    },
  });

  const items: FaskesPublikItem[] = rows.map((f) => ({
    id: f.id,
    kodeFaskes: f.kodeFaskes,
    nama: f.nama,
    tipe: f.tipe,
    alamat: f.alamat,
    kota: f.kota,
    kontak: f.kontak,
    spesialisasiList: f.spesialisasiList,
    kategoriPenyakit: f.kategoriPenyakit,
    status: f.status,
    createdAt: f.createdAt.toISOString(),
    doctors: f.doctors,
  }));

  return {
    items,
    diambilPada: new Date().toISOString(),
  };
}
