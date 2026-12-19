"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/lib/auth";

export type AuthActionState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password", string>>;
};

const PESAN_GAGAL_MASUK = "Email atau kata sandi salah.";

const SkemaDaftar = z.object({
  name: z
    .string({ message: "Nama wajib diisi." })
    .trim()
    .min(2, { message: "Nama minimal 2 karakter." })
    .max(100, { message: "Nama maksimal 100 karakter." }),
  email: z
    .string({ message: "Email wajib diisi." })
    .trim()
    .email({ message: "Format email tidak valid." }),
  password: z
    .string({ message: "Kata sandi wajib diisi." })
    .min(8, { message: "Kata sandi minimal 8 karakter." })
    .max(128, { message: "Kata sandi maksimal 128 karakter." }),
});

const SkemaMasuk = SkemaDaftar.pick({ email: true, password: true });

export async function daftar(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = SkemaDaftar.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    const fieldErrors: Partial<Record<"name" | "email" | "password", string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "name" || key === "email" || key === "password") {
        fieldErrors[key] ??= issue.message;
      }
    }
    return {
      error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
      fieldErrors,
    };
  }

  try {
    await auth.api.signUpEmail({
      body: parsed.data,
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return {
        error: error.message || "Pendaftaran gagal. Silakan periksa kembali data Anda.",
      };
    }
    throw error;
  }

  redirect("/beranda");
}

export async function masuk(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = SkemaMasuk.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { error: PESAN_GAGAL_MASUK };
  }

  try {
    await auth.api.signInEmail({
      body: parsed.data,
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return { error: PESAN_GAGAL_MASUK };
    }
    throw error;
  }

  redirect("/beranda");
}

export async function keluar(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect("/login");
}
