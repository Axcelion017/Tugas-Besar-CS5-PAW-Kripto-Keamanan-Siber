import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { normalizeRole, type NormalizedUserRole, type UserRole } from "@/lib/auth/types";
import type { Pengguna, Peran } from "@/lib/otorisasi";

export type SesiPengguna = Pengguna & {
  name: string;
  email: string;
  hisRole?: NormalizedUserRole;
};

function normalisasiPeran(role: unknown): Peran {
  return role === "admin" || role === "ADMIN" ? "ADMIN" : "PENGGUNA";
}

export const ambilSesi = cache(async (): Promise<SesiPengguna | null> => {
  const sesi = await auth.api.getSession({
    headers: await headers(),
  });

  if (!sesi?.user) {
    return null;
  }

  const status = (sesi.user as { status?: string }).status;
  if (status === "SUSPENDED" || status === "REJECTED") {
    return null;
  }

  const rawRole = (sesi.user as { role?: string }).role;

  return {
    id: sesi.user.id,
    name: sesi.user.name || sesi.user.email,
    email: sesi.user.email,
    peran: normalisasiPeran(rawRole),
    hisRole: normalizeRole((rawRole || "pasien") as UserRole),
  };
});

export async function sesiWajib(): Promise<SesiPengguna> {
  const sesi = await ambilSesi();
  if (!sesi) {
    redirect("/masuk");
  }
  return sesi;
}
