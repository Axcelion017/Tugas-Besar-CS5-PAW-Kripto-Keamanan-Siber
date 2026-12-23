"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";
import { FaskesIdSchema } from "@/lib/validations/api/faskes-appointments";
import { SkemaBuatItem } from "@/lib/validations/item";

export type ItemActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Partial<Record<"nama" | "tipe" | "alamat" | "kota" | "kontak", string>>;
};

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

  const rawTipe = formData.get("tipe");
  const payload: Record<string, unknown> = {
    nama: formData.get("nama"),
    alamat: formData.get("alamat"),
    kota: formData.get("kota"),
    kontak: formData.get("kontak"),
  };
  if (rawTipe !== null && rawTipe !== "") {
    payload.tipe = rawTipe;
  }

  const parsed = SkemaBuatItem.safeParse(payload);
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
