import { z } from "zod";
import { FaskesTypeEnum } from "@/lib/validations/api/faskes-appointments";

/**
 * Skema validasi pembuatan item faskes milik pengguna/admin.
 * Menggunakan `z.strictObject` agar field tambahan tidak dikenal (seperti `pemilikId`)
 * langsung ditolak untuk mencegah mass-assignment, serta `.trim()` sebelum `.min(...)`.
 */
export const SkemaBuatItem = z.strictObject({
  nama: z
    .string({ message: "Nama faskes wajib diisi." })
    .trim()
    .min(3, { message: "Nama faskes minimal 3 karakter." })
    .max(150, { message: "Nama faskes maksimal 150 karakter." }),
  tipe: FaskesTypeEnum.default("KLINIK_PRATAMA"),
  alamat: z
    .string({ message: "Alamat wajib diisi." })
    .trim()
    .min(5, { message: "Alamat minimal 5 karakter." })
    .max(500, { message: "Alamat maksimal 500 karakter." }),
  kota: z
    .string({ message: "Kota wajib diisi." })
    .trim()
    .min(2, { message: "Kota minimal 2 karakter." })
    .max(100, { message: "Kota maksimal 100 karakter." }),
  kontak: z
    .string({ message: "Kontak wajib diisi." })
    .trim()
    .min(6, { message: "Kontak minimal 6 karakter." })
    .max(50, { message: "Kontak maksimal 50 karakter." }),
});

export type InputSkemaBuatItem = z.infer<typeof SkemaBuatItem>;
