import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  ambilItemMilik,
  buatItemMilik,
  daftarItemMilik,
  hapusItemMilik,
} from "@/lib/layanan/item";
import { bersihkanDb, buatAkunUji, buatItemUji, type AkunUji } from "@/tests/fixture";

describe("Integrasi DAL lib/layanan/item.ts pada produk_test (PostgreSQL)", () => {
  let pengguna1: AkunUji;
  let pengguna2: AkunUji;
  let admin: AkunUji;

  beforeEach(async () => {
    await bersihkanDb();
    pengguna1 = await buatAkunUji({
      nama: "Pengguna Satu Uji",
      emailPrefix: "pengguna1",
      peran: "PENGGUNA",
    });
    pengguna2 = await buatAkunUji({
      nama: "Pengguna Dua Uji",
      emailPrefix: "pengguna2",
      peran: "PENGGUNA",
    });
    admin = await buatAkunUji({
      nama: "Admin Uji",
      emailPrefix: "admin",
      peran: "ADMIN",
    });
  });

  it("daftarItemMilik hanya mengembalikan item milik pemanggil untuk PENGGUNA dan semua item untuk ADMIN", async () => {
    const item1 = await buatItemUji(pengguna1, {
      id: "FAS-UJI-101",
      kodeFaskes: "FK-UJI-101",
      nama: "Klinik Milik Pengguna Satu",
    });
    const item2 = await buatItemUji(pengguna2, {
      id: "FAS-UJI-102",
      kodeFaskes: "FK-UJI-102",
      nama: "Klinik Milik Pengguna Dua",
    });

    const daftarP1 = await daftarItemMilik(pengguna1);
    const daftarP2 = await daftarItemMilik(pengguna2);
    const daftarAdmin = await daftarItemMilik(admin);

    expect(daftarP1.map((i) => i.id)).toEqual([item1.id]);
    expect(daftarP2.map((i) => i.id)).toEqual([item2.id]);
    expect(daftarAdmin.map((i) => i.id).sort()).toEqual([item1.id, item2.id].sort());
  });

  it("ambilItemMilik mengembalikan null saat mengambil item milik pengguna lain (Anti-IDOR)", async () => {
    const item1 = await buatItemUji(pengguna1, {
      id: "FAS-UJI-201",
      kodeFaskes: "FK-UJI-201",
      nama: "Klinik Pribadi Pengguna Satu",
    });
    const item2 = await buatItemUji(pengguna2, {
      id: "FAS-UJI-202",
      kodeFaskes: "FK-UJI-202",
      nama: "Klinik Rahasia Pengguna Dua",
    });

    const aksesSendiri = await ambilItemMilik(pengguna1, item1.id);
    const aksesOrangLain = await ambilItemMilik(pengguna1, item2.id);
    const aksesAdmin = await ambilItemMilik(admin, item2.id);

    expect(aksesSendiri?.id).toBe(item1.id);
    expect(aksesSendiri?.pemilikId).toBe(pengguna1.id);
    expect(aksesOrangLain).toBeNull();
    expect(aksesAdmin?.id).toBe(item2.id);
  });

  it("hapusItemMilik tidak menghapus item milik orang lain dan hanya menghapus item milik sendiri", async () => {
    const item1 = await buatItemUji(pengguna1, {
      id: "FAS-UJI-301",
      kodeFaskes: "FK-UJI-301",
      nama: "Klinik Hapus Pengguna Satu",
    });
    const item2 = await buatItemUji(pengguna2, {
      id: "FAS-UJI-302",
      kodeFaskes: "FK-UJI-302",
      nama: "Klinik Dilindungi Pengguna Dua",
    });

    const gagalHapus = await hapusItemMilik(pengguna1, item2.id);
    expect(gagalHapus.count).toBe(0);

    const sisaItem2 = await prisma.faskes.count({ where: { id: item2.id } });
    expect(sisaItem2).toBe(1);

    const suksesHapus = await hapusItemMilik(pengguna1, item1.id);
    expect(suksesHapus.count).toBe(1);

    const sisaItem1 = await prisma.faskes.count({ where: { id: item1.id } });
    expect(sisaItem1).toBe(0);
  });

  it("buatItemMilik menolak pengguna tanpa izin item:buat dan mengisi nilai bawaan dengan benar", async () => {
    await expect(
      buatItemMilik(
        { id: "usr-anon", peran: "TAMU" as AkunUji["peran"] },
        {
          nama: "Klinik Ilegal",
          alamat: "Jl. Tidak Sah No. 1",
          kota: "Yogyakarta",
          kontak: "0274-000000",
        }
      )
    ).rejects.toThrow("Tidak memiliki izin untuk membuat item.");

    const otomatis = await buatItemMilik(pengguna1, {
      nama: "  Klinik Default ID  ",
      alamat: "  Jl. Otomatis No. 7  ",
      kota: "  Sleman  ",
      kontak: "  0274-777888  ",
    });
    expect(otomatis.id.startsWith("FAS-")).toBe(true);
    expect(otomatis.kodeFaskes.startsWith("FK-")).toBe(true);
    expect(otomatis.nama).toBe("Klinik Default ID");
    expect(otomatis.tipe).toBe("KLINIK_PRATAMA");
    expect(otomatis.pemilikId).toBe(pengguna1.id);
  });
});
