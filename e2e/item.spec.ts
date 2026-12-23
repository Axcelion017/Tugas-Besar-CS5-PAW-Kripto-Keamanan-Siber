import path from "node:path";
import { test, expect } from "@playwright/test";

const ADMIN_AUTH = path.resolve(process.cwd(), "playwright/.auth/admin.json");
const PENGGUNA1_AUTH = path.resolve(
  process.cwd(),
  "playwright/.auth/pengguna1.json"
);

test.describe("Alur tambah item faskes dan verifikasi tampil di katalog (E2E)", () => {
  test.use({ storageState: ADMIN_AUTH });

  test("admin menambah faskes lewat formulir /admin/faskes lalu tampil di tabel dan katalog /pasien/faskes", async ({
    page,
    browser,
  }) => {
    const namaFaskesBaru = "Klinik Pratama E2E Modul 12";

    await page.goto("/admin/faskes");
    await expect(
      page.getByRole("heading", {
        name: "Master Fasilitas Kesehatan & Ransomware Kill-Switch",
      })
    ).toBeVisible();

    await page.getByLabel("Nama Fasilitas Kesehatan *").fill(namaFaskesBaru);
    await page.getByLabel("Tipe Fasilitas").selectOption("Klinik Pratama");
    await page.getByLabel("Kota / Kabupaten").fill("Sleman");
    await page
      .getByLabel("Alamat Lengkap")
      .fill("Jl. Pengujian E2E Modul 12 No. 88");

    await page.getByRole("button", { name: "Daftarkan Faskes" }).click();

    await expect(
      page.getByRole("status").filter({ hasText: namaFaskesBaru }).first()
    ).toBeVisible();
    await expect(
      page.getByRole("cell", { name: new RegExp(namaFaskesBaru) })
    ).toBeVisible();

    // Verifikasi faskes baru juga tampil di katalog publik pasien (/pasien/faskes)
    const pasienContext = await browser.newContext({
      storageState: PENGGUNA1_AUTH,
    });
    try {
      const pasienPage = await pasienContext.newPage();
      await pasienPage.goto("/pasien/faskes");
      await expect(pasienPage.getByText(namaFaskesBaru)).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await pasienContext.close();
    }
  });
});
