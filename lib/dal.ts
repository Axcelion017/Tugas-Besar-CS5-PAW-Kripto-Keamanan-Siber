import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Pengguna, Peran } from "@/lib/otorisasi";

export type SesiPengguna = Pengguna & {
  name: string;
  email: string;
};

function normalisasiPeran(role: unknown): Peran {
  return role === "ADMIN" ? "ADMIN" : "PENGGUNA";
}

export const ambilSesi = cache(async (): Promise<SesiPengguna | null> => {
  const sesi = await auth.api.getSession({
    headers: await headers(),
  });

  if (!sesi?.user) {
    return null;
  }

  return {
    id: sesi.user.id,
    name: sesi.user.name,
    email: sesi.user.email,
    peran: normalisasiPeran(sesi.user.role),
  };
});

export async function sesiWajib(): Promise<SesiPengguna> {
  const sesi = await ambilSesi();
  if (!sesi) {
    redirect("/masuk");
  }
  return sesi;
}
