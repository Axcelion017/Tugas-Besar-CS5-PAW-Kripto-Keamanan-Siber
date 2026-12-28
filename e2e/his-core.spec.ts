import path from "node:path";
import { test, expect } from "@playwright/test";

const PENGGUNA1_AUTH = path.resolve(
  process.cwd(),
  "playwright/.auth/pengguna1.json"
);
const ADMIN_AUTH = path.resolve(process.cwd(), "playwright/.auth/admin.json");

test.describe("Alur Inti HIS JagaMedis (E2E Browser — v1.0)", () => {
  test("Halaman publik '/' & kontrak API v1 mengembalikan header keamanan, health 200, OpenAPI 3.1, & menolak 401 tanpa sesi", async ({
    browser,
    request,
  }) => {
    const anonContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    try {
      const page = await anonContext.newPage();
      const homeRes = await page.goto("/");
      expect(homeRes?.status()).toBe(200);
      expect(homeRes?.headers()["x-frame-options"]).toBe("DENY");
      expect(homeRes?.headers()["x-content-type-options"]).toBe("nosniff");
      expect(homeRes?.headers()["content-security-policy"]).toContain("default-src 'self'");
      expect(homeRes?.headers()["x-powered-by"]).toBeUndefined();

      await expect(page.getByText(/JagaMedis/i).first()).toBeVisible();
    } finally {
      await anonContext.close();
    }

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = (await healthRes.json()) as { status?: string; database?: string };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.database).toBe("connected");

    const openApiRes = await request.get("/api/v1/openapi.json");
    expect(openApiRes.status()).toBe(200);
    const openApiJson = (await openApiRes.json()) as { openapi?: string; paths?: object };
    expect(openApiJson.openapi).toBe("3.1.0");
    expect(Object.keys(openApiJson.paths || {}).length).toBeGreaterThanOrEqual(20);

    const rmeUnauth = await request.get("/api/v1/medical-records");
    expect(rmeUnauth.status()).toBe(401);
    expect(rmeUnauth.headers()["content-type"]).toContain("application/problem+json");

    const auditUnauth = await request.get("/api/v1/audit-logs");
    expect(auditUnauth.status()).toBe(401);
  });

  test("Portal Pasien terautentikasi dapat menjelajah direktori faskes, consent, & mempertahankan sesi pada rute faskes tidak ditemukan", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: PENGGUNA1_AUTH });
    try {
      const page = await context.newPage();

      await page.goto("/pasien/faskes");
      await expect(
        page.getByRole("heading", { name: /Direktori & Pencarian Fasilitas Kesehatan/i })
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText("Klinik Uji Pengguna Satu")).toBeVisible();

      // Pastikan in-dashboard not-found mempertahankan sesi & tidak melempar ke /login
      await page.goto("/pasien/faskes/FAS-TIDAK-TERDAFTAR-999");
      await expect(page).toHaveURL(/\/pasien\/faskes\/FAS-TIDAK-TERDAFTAR-999$/);
      await expect(
        page.getByRole("heading", { name: /Fasilitas Kesehatan Tidak Ditemukan/i })
      ).toBeVisible({ timeout: 15_000 });

      await page.goto("/pasien/consent");
      await expect(page).toHaveURL(/\/pasien\/consent$/);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 15_000 });
    } finally {
      await context.close();
    }
  });

  test("Konsol Admin terautentikasi menampilkan master faskes, SIEM monitor, dan registri kunci publik Ed25519 e-KYD", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: ADMIN_AUTH });
    try {
      const page = await context.newPage();

      await page.goto("/admin/faskes");
      await expect(
        page.getByRole("heading", { name: /Master Fasilitas Kesehatan/i })
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText("Klinik Uji Pengguna Satu")).toBeVisible();

      await page.goto("/admin/siem-monitor");
      await expect(page).toHaveURL(/\/admin\/siem-monitor$/);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 15_000 });

      await page.goto("/admin/verifikasi-kyd");
      await expect(
        page.getByText(/Registri Kunci Publik Tanda Tangan Digital Dokter/i)
      ).toBeVisible({ timeout: 15_000 });
    } finally {
      await context.close();
    }
  });
});
