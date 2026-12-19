import "server-only";
import { z } from "zod";
import { FaskesTypeEnum } from "@/lib/validations/api/faskes-appointments";

export type ItemRouteParams = { params: Promise<{ id: string }> };

export const PatchItemIdSchema = z.union(
  [
    z
      .string({ message: "Parameter ID item wajib diisi." })
      .trim()
      .regex(/^[A-Za-z][A-Za-z0-9_-]{2,31}$/, {
        message: "Format ID item string tidak valid.",
      }),
    z.coerce
      .number({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .int({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .positive({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .transform((n) => String(n)),
  ],
  {
    message:
      "Parameter ID item tidak valid (harus ID faskes valid atau bilangan bulat positif).",
  }
);

const PatchItemStringListItem = z
  .string({ message: "Elemen daftar harus berupa teks." })
  .trim()
  .min(1, { message: "Elemen daftar tidak boleh kosong." })
  .max(100, { message: "Elemen daftar maksimal 100 karakter." });

export const PatchItemBodySchema = z
  .strictObject({
    nama: z
      .string({ message: "Nama item faskes harus berupa teks." })
      .trim()
      .min(3, { message: "Nama item faskes minimal 3 karakter." })
      .max(150, { message: "Nama item faskes maksimal 150 karakter." })
      .optional(),
    tipe: FaskesTypeEnum.optional(),
    alamat: z
      .string({ message: "Alamat harus berupa teks." })
      .trim()
      .min(5, { message: "Alamat minimal 5 karakter." })
      .max(500, { message: "Alamat maksimal 500 karakter." })
      .optional(),
    kota: z
      .string({ message: "Kota harus berupa teks." })
      .trim()
      .min(2, { message: "Nama kota minimal 2 karakter." })
      .max(100, { message: "Nama kota maksimal 100 karakter." })
      .optional(),
    kontak: z
      .string({ message: "Kontak harus berupa teks." })
      .trim()
      .min(6, { message: "Kontak minimal 6 karakter." })
      .max(50, { message: "Kontak maksimal 50 karakter." })
      .optional(),
    spesialisasiList: z
      .array(PatchItemStringListItem, {
        message: "spesialisasiList harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 spesialisasi per faskes." })
      .optional(),
    kategoriPenyakit: z
      .array(PatchItemStringListItem, {
        message: "kategoriPenyakit harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 kategori penyakit per faskes." })
      .optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu kolom perubahan wajib diisi.",
  });
