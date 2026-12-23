import fs from "node:fs";
import path from "node:path";
import { test as setup, expect } from "@playwright/test";

const AUTH_DIR = path.resolve(process.cwd(), "playwright/.auth");

const AKUN_UJI = [
  {
    nama: "pengguna1",
    email: "pengguna1@uji.local",
    targetPath: /\/pasien$/,
  },
  {
    nama: "pengguna2",
    email: "pengguna2@uji.local",
    targetPath: /\/pasien$/,
  },
  {
    nama: "admin",
    email: "admin@uji.local",
    targetPath: /\/admin$/,
  },
] as const;

for (const akun of AKUN_UJI) {
  setup(`autentikasi awal untuk ${akun.nama}`, async ({ page }) => {
    const sandi = process.env.SANDI_UJI?.trim();
    if (!sandi) {
      throw new Error("Variabel SANDI_UJI belum tersedia pada .env.test.");
    }

    fs.mkdirSync(AUTH_DIR, { recursive: true });

    await page.goto("/login");
    await page.getByLabel("NIK / Username / Email").fill(akun.email);
    await page.getByLabel("Kata Sandi (Password)").fill(sandi);
    await page.getByRole("button", { name: "Masuk ke Sistem" }).click();

    await expect(page).toHaveURL(akun.targetPath, { timeout: 15_000 });

    const authFile = path.join(AUTH_DIR, `${akun.nama}.json`);
    await page.context().storageState({ path: authFile });
  });
}
