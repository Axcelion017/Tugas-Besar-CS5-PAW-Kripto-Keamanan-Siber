import { describe, it, expect, beforeEach, vi } from "vitest";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

vi.mock("@/lib/layanan/item", () => ({
  buatItemMilik: vi.fn(),
  hapusItemMilik: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import { revalidatePath } from "next/cache";
import { ambilSesi, type SesiPengguna } from "@/lib/dal";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";
import { buatItem, hapusItem } from "@/app/dasbor/actions";

const mockAmbilSesi = vi.mocked(ambilSesi);
const mockBuatItemMilik = vi.mocked(buatItemMilik);
const mockHapusItemMilik = vi.mocked(hapusItemMilik);
const mockRevalidatePath = vi.mocked(revalidatePath);

const SESI_PENGGUNA_1: SesiPengguna = {
  id: "usr-pengguna-1",
  name: "Pengguna Satu",
  email: "pengguna1@uji.local",
  peran: "PENGGUNA",
  hisRole: "pasien",
};

function buatFormItemValid(ekstra?: Record<string, string>): FormData {
  const fd = new FormData();
  fd.set("nama", "Klinik Pratama Harapan");
  fd.set("tipe", "KLINIK_PRATAMA");
  fd.set("alamat", "Jl. Merdeka Barat No. 45");
  fd.set("kota", "Yogyakarta");
  fd.set("kontak", "0274-512345");
  if (ekstra) {
    for (const [k, v] of Object.entries(ekstra)) {
      fd.set(k, v);
    }
  }
  return fd;
}

describe("app/dasbor/actions.ts — Server Actions buatItem & hapusItem (Unit Test)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("buatItem menolak permintaan tanpa sesi dan tidak memanggil DAL maupun revalidatePath", async () => {
    mockAmbilSesi.mockResolvedValue(null);

    const hasil = await buatItem({}, buatFormItemValid());

    expect(hasil).toEqual({
      error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu.",
    });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(0);
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });

  it("buatItem selalu mengambil pemilik dari sesi walaupun formData mengirim pemilikId lain", async () => {
    mockAmbilSesi.mockResolvedValue(SESI_PENGGUNA_1);
    mockBuatItemMilik.mockResolvedValue({
      id: "FAS-12345678",
      kodeFaskes: "FK-12345678",
      nama: "Klinik Pratama Harapan",
      tipe: "KLINIK_PRATAMA",
      alamat: "Jl. Merdeka Barat No. 45",
      kota: "Yogyakarta",
      kontak: "0274-512345",
      spesialisasiList: [],
      kategoriPenyakit: [],
      status: "ACTIVE",
      pemilikId: SESI_PENGGUNA_1.id,
      createdAt: new Date("2026-12-22T00:00:00.000Z"),
    });

    const formData = buatFormItemValid({ pemilikId: "usr-penyerang-999" });
    const hasil = await buatItem({}, formData);

    expect(hasil).toEqual({ success: "Item faskes berhasil ditambahkan." });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(1);
    expect(mockBuatItemMilik).toHaveBeenCalledWith(SESI_PENGGUNA_1, {
      nama: "Klinik Pratama Harapan",
      tipe: "KLINIK_PRATAMA",
      alamat: "Jl. Merdeka Barat No. 45",
      kota: "Yogyakarta",
      kontak: "0274-512345",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dasbor");
  });

  it("buatItem mengembalikan fieldErrors bila input tidak valid dan tidak memanggil DAL", async () => {
    mockAmbilSesi.mockResolvedValue(SESI_PENGGUNA_1);

    const fd = new FormData();
    fd.set("nama", "AB");
    fd.set("tipe", "TIDAK_VALID");
    fd.set("alamat", "Jl");
    fd.set("kota", "A");
    fd.set("kontak", "123");

    const hasil = await buatItem({}, fd);

    expect(hasil.error).toBe("Nama faskes minimal 3 karakter.");
    expect(hasil.fieldErrors).toEqual({
      nama: "Nama faskes minimal 3 karakter.",
      tipe: "Tipe faskes harus salah satu dari RUMAH_SAKIT, KLINIK_PRATAMA, atau PUSKESMAS.",
      alamat: "Alamat minimal 5 karakter.",
      kota: "Kota minimal 2 karakter.",
      kontak: "Kontak minimal 6 karakter.",
    });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(0);
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });

  it("buatItem menolak peran yang tidak memiliki izin item:buat", async () => {
    mockAmbilSesi.mockResolvedValue({
      ...SESI_PENGGUNA_1,
      peran: "TAMU" as SesiPengguna["peran"],
    });

    const hasil = await buatItem({}, buatFormItemValid());

    expect(hasil).toEqual({
      error: "Anda tidak memiliki izin untuk membuat item.",
    });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(0);
  });

  it("buatItem menangani galat Prisma P2002 (duplikat kodeFaskes) dan galat umum", async () => {
    mockAmbilSesi.mockResolvedValue(SESI_PENGGUNA_1);

    const errP2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "7.10.1",
    });
    mockBuatItemMilik.mockRejectedValueOnce(errP2002);

    const hasilDuplikat = await buatItem({}, buatFormItemValid());
    expect(hasilDuplikat).toEqual({
      error: "Kode faskes sudah digunakan. Silakan coba lagi.",
    });

    mockBuatItemMilik.mockRejectedValueOnce(new Error("DB timeout"));
    const hasilUmum = await buatItem({}, buatFormItemValid());
    expect(hasilUmum).toEqual({
      error: "Gagal menyimpan item faskes. Silakan coba lagi.",
    });
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });

  it("hapusItem menolak tanpa sesi, ID tidak valid, item tidak ditemukan, relasi P2003, galat umum, dan sukses saat valid", async () => {
    const fd = new FormData();
    fd.set("id", "FAS-9001");

    // 1. Tanpa sesi
    mockAmbilSesi.mockResolvedValueOnce(null);
    expect(await hapusItem({}, fd)).toEqual({
      error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu.",
    });
    expect(mockHapusItemMilik).toHaveBeenCalledTimes(0);

    // 2. ID tidak valid
    mockAmbilSesi.mockResolvedValueOnce(SESI_PENGGUNA_1);
    const fdInvalid = new FormData();
    fdInvalid.set("id", "!");
    expect(await hapusItem({}, fdInvalid)).toEqual({
      error: "Item tidak ditemukan.",
    });

    // 3. Tidak ditemukan / bukan milik pemanggil (count === 0)
    mockAmbilSesi.mockResolvedValueOnce(SESI_PENGGUNA_1);
    mockHapusItemMilik.mockResolvedValueOnce({ count: 0 });
    expect(await hapusItem({}, fd)).toEqual({
      error: "Item tidak ditemukan.",
    });

    // 4. Relasi aktif (Prisma P2003)
    mockAmbilSesi.mockResolvedValueOnce(SESI_PENGGUNA_1);
    mockHapusItemMilik.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("FK constraint", {
        code: "P2003",
        clientVersion: "7.10.1",
      })
    );
    expect(await hapusItem({}, fd)).toEqual({
      error: "Item tidak dapat dihapus karena masih memiliki data relasi aktif.",
    });

    // 5. Galat umum
    mockAmbilSesi.mockResolvedValueOnce(SESI_PENGGUNA_1);
    mockHapusItemMilik.mockRejectedValueOnce(new Error("Connection reset"));
    expect(await hapusItem({}, fd)).toEqual({
      error: "Gagal menghapus item.",
    });

    // 6. Sukses
    mockAmbilSesi.mockResolvedValueOnce(SESI_PENGGUNA_1);
    mockHapusItemMilik.mockResolvedValueOnce({ count: 1 });
    expect(await hapusItem({}, fd)).toEqual({
      success: "Item berhasil dihapus.",
    });
    expect(mockHapusItemMilik).toHaveBeenLastCalledWith(SESI_PENGGUNA_1, "FAS-9001");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dasbor");
  });
});
