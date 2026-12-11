"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";
import { FaskesIdSchema, FaskesTypeEnum } from "@/lib/validations/api/faskes-appointments";

export type ItemActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Partial<Record<"nama" | "tipe" | "alamat" | "kota" | "kontak", string>>;
};

const SkemaBuatItem = z.object({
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

export async function buatItem(
  _prevState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return { error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu." };
  }

  if (!boleh(pengguna, "item:buat")) {
    return { error: "Anda tidak memiliki izin untuk membuat item." };
  }

  const parsed = SkemaBuatItem.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: ItemActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (
        key === "nama" ||
        key === "tipe" ||
        key === "alamat" ||
        key === "kota" ||
        key === "kontak"
      ) {
        fieldErrors[key] ??= issue.message;
      }
    }
    return {
      error: parsed.error.issues[0]?.message ?? "Data item tidak valid.",
      fieldErrors,
    };
  }

  try {
    await buatItemMilik(pengguna, parsed.data);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Kode faskes sudah digunakan. Silakan coba lagi." };
    }
    return { error: "Gagal menyimpan item faskes. Silakan coba lagi." };
  }

  revalidatePath("/dasbor");
  return { success: "Item faskes berhasil ditambahkan." };
}

export async function hapusItem(
  _prevState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return { error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu." };
  }

  const parsedId = FaskesIdSchema.safeParse(formData.get("id"));
  if (!parsedId.success) {
    return { error: "Item tidak ditemukan." };
  }

  try {
    const hasil = await hapusItemMilik(pengguna, parsedId.data);
    if (hasil.count === 0) {
      return { error: "Item tidak ditemukan." };
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return {
        error: "Item tidak dapat dihapus karena masih memiliki data relasi aktif.",
      };
    }
    return { error: "Gagal menghapus item." };
  }

  revalidatePath("/dasbor");
  return { success: "Item berhasil dihapus." };
}
