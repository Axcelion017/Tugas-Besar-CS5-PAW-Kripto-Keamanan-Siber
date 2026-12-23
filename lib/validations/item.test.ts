import { describe, it, expect } from "vitest";
import { SkemaBuatItem } from "@/lib/validations/item";

const DATA_DASAR = {
  nama: "Klinik Sehat Nusantara",
  tipe: "KLINIK_PRATAMA" as const,
  alamat: "Jl. Kaliurang KM 6 No. 12",
  kota: "Sleman",
  kontak: "0274-555123",
};

describe("SkemaBuatItem — validasi input & z.strictObject (Unit Test)", () => {
  it.each<{
    skenario: string;
    masukan: Record<string, unknown>;
    harusLolos: boolean;
    pesanGalat?: string;
    namaHasil?: string;
  }>([
    {
      skenario: "data sah lengkap diterima dan di-trim",
      masukan: {
        ...DATA_DASAR,
        nama: "  RS Harapan Bunda  ",
        tipe: "RUMAH_SAKIT",
      },
      harusLolos: true,
      namaHasil: "RS Harapan Bunda",
    },
    {
      skenario: "data sah tanpa tipe memakai nilai bawaan KLINIK_PRATAMA",
      masukan: {
        nama: "Klinik Sentosa",
        alamat: "Jl. Magelang KM 4",
        kota: "Yogyakarta",
        kontak: "0274-888999",
      },
      harusLolos: true,
      namaHasil: "Klinik Sentosa",
    },
    {
      skenario: "nilai batas: nama tepat 3 karakter diterima",
      masukan: {
        ...DATA_DASAR,
        nama: "RSU",
      },
      harusLolos: true,
      namaHasil: "RSU",
    },
    {
      skenario: "nilai batas: nama 2 karakter ditolak",
      masukan: {
        ...DATA_DASAR,
        nama: "RS",
      },
      harusLolos: false,
      pesanGalat: "Nama faskes minimal 3 karakter.",
    },
    {
      skenario: "nama hanya spasi ditolak karena .trim() sebelum .min(3)",
      masukan: {
        ...DATA_DASAR,
        nama: "     ",
      },
      harusLolos: false,
      pesanGalat: "Nama faskes minimal 3 karakter.",
    },
    {
      skenario: "tipe/kategori di luar enum FaskesTypeEnum ditolak",
      masukan: {
        ...DATA_DASAR,
        tipe: "APOTEK_ILEGAL",
      },
      harusLolos: false,
      pesanGalat:
        "Tipe faskes harus salah satu dari RUMAH_SAKIT, KLINIK_PRATAMA, atau PUSKESMAS.",
    },
    {
      skenario: "field tambahan pemilikId ditolak oleh z.strictObject",
      masukan: {
        ...DATA_DASAR,
        pemilikId: "usr-penyerang-999",
      },
      harusLolos: false,
    },
  ])("$skenario", ({ masukan, harusLolos, pesanGalat, namaHasil }) => {
    const hasil = SkemaBuatItem.safeParse(masukan);
    expect(hasil.success).toBe(harusLolos);

    if (harusLolos && hasil.success) {
      expect(hasil.data.nama).toBe(namaHasil);
      if (masukan.tipe === undefined) {
        expect(hasil.data.tipe).toBe("KLINIK_PRATAMA");
      }
    }

    if (!harusLolos && !hasil.success) {
      if (pesanGalat) {
        expect(hasil.error.issues[0]?.message).toBe(pesanGalat);
      } else {
        expect(hasil.error.issues[0]?.code).toBe("unrecognized_keys");
      }
    }
  });
});
