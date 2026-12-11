import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi, type SesiPengguna } from "@/lib/dal";
import { hapusItem } from "@/app/dasbor/actions";
import { A, B, ITEM_A_ID, buatDataUji } from "../data-uji";

const mockAmbilSesi = vi.mocked(ambilSesi);
const mockRevalidatePath = vi.mocked(revalidatePath);

describe("Server Action hapusItem — Perlindungan Sesi & Anti-IDOR (Modul 10)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await buatDataUji();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each<{
    skenario: string;
    sesi: SesiPengguna | null;
    harusGagal: boolean;
    sisaBaris: number;
  }>([
    {
      skenario: "tanpa sesi ditolak dan baris DB tidak terhapus",
      sesi: null,
      harusGagal: true,
      sisaBaris: 1,
    },
    {
      skenario: "pengguna lain B (IDOR) ditolak dan baris DB tidak terhapus",
      sesi: B,
      harusGagal: true,
      sisaBaris: 1,
    },
    {
      skenario: "pemilik A berhasil menghapus item miliknya dan memanggil revalidatePath",
      sesi: A,
      harusGagal: false,
      sisaBaris: 0,
    },
  ])(
    "hapusItem — $skenario",
    async ({ sesi, harusGagal, sisaBaris }) => {
      mockAmbilSesi.mockResolvedValue(sesi);

      const formData = new FormData();
      formData.set("id", ITEM_A_ID);

      const hasil = await hapusItem({}, formData);

      if (harusGagal) {
        expect(hasil.error).toBeTruthy();
        expect(mockRevalidatePath).not.toHaveBeenCalled();
      } else {
        expect(hasil.error).toBeUndefined();
        expect(hasil.success).toBeTruthy();
        expect(mockRevalidatePath).toHaveBeenCalledWith("/dasbor");
      }

      const jumlahTersisa = await prisma.faskes.count({
        where: { id: ITEM_A_ID },
      });
      expect(jumlahTersisa).toBe(sisaBaris);
    }
  );
});
