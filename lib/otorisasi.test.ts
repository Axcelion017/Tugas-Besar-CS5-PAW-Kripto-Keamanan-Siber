import { describe, it, expect } from "vitest";
import { boleh, cakupanItem, type Izin, type Pengguna } from "@/lib/otorisasi";

const PENGGUNA_BIASA: Pengguna = { id: "usr-pengguna-1", peran: "PENGGUNA" };
const PENGGUNA_ADMIN: Pengguna = { id: "usr-admin-1", peran: "ADMIN" };

describe("lib/otorisasi — matriks akses RBAC & cakupanItem (Unit Test)", () => {
  it.each<{
    skenario: string;
    pengguna: Pengguna | null | undefined;
    izin: Izin;
    harapan: boolean;
  }>([
    { skenario: "PENGGUNA boleh item:buat", pengguna: PENGGUNA_BIASA, izin: "item:buat", harapan: true },
    { skenario: "PENGGUNA tidak boleh item:kelola-semua", pengguna: PENGGUNA_BIASA, izin: "item:kelola-semua", harapan: false },
    { skenario: "PENGGUNA tidak boleh pengguna:lihat", pengguna: PENGGUNA_BIASA, izin: "pengguna:lihat", harapan: false },
    { skenario: "PENGGUNA tidak boleh pengguna:ubah-peran", pengguna: PENGGUNA_BIASA, izin: "pengguna:ubah-peran", harapan: false },
    { skenario: "ADMIN boleh item:buat", pengguna: PENGGUNA_ADMIN, izin: "item:buat", harapan: true },
    { skenario: "ADMIN boleh item:kelola-semua", pengguna: PENGGUNA_ADMIN, izin: "item:kelola-semua", harapan: true },
    { skenario: "ADMIN boleh pengguna:lihat", pengguna: PENGGUNA_ADMIN, izin: "pengguna:lihat", harapan: true },
    { skenario: "ADMIN boleh pengguna:ubah-peran", pengguna: PENGGUNA_ADMIN, izin: "pengguna:ubah-peran", harapan: true },
    { skenario: "null ditolak untuk item:buat", pengguna: null, izin: "item:buat", harapan: false },
    { skenario: "undefined ditolak untuk item:kelola-semua", pengguna: undefined, izin: "item:kelola-semua", harapan: false },
    { skenario: "null ditolak untuk pengguna:lihat", pengguna: null, izin: "pengguna:lihat", harapan: false },
    { skenario: "undefined ditolak untuk pengguna:ubah-peran", pengguna: undefined, izin: "pengguna:ubah-peran", harapan: false },
  ])("$skenario", ({ pengguna, izin, harapan }) => {
    expect(boleh(pengguna, izin)).toBe(harapan);
  });

  it("menolak izin yang tidak terdaftar dalam matriks IZIN (fail-closed)", () => {
    expect(boleh(PENGGUNA_ADMIN, "item:tidak-ada" as Izin)).toBe(false);
  });

  it("cakupanItem mengembalikan filter pemilikId untuk PENGGUNA dan objek kosong untuk ADMIN", () => {
    expect(cakupanItem(PENGGUNA_BIASA)).toEqual({ pemilikId: "usr-pengguna-1" });
    expect(cakupanItem(PENGGUNA_ADMIN)).toEqual({});
  });
});
