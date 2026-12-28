import path from "node:path";
import { test, expect } from "@playwright/test";
import { Client } from "pg";

const PENGGUNA1_AUTH = path.resolve(
  process.cwd(),
  "playwright/.auth/pengguna1.json"
);
const ADMIN_AUTH = path.resolve(process.cwd(), "playwright/.auth/admin.json");

async function hitungFaskesDiDbUji(kodeFaskes?: string): Promise<number> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL tidak tersedia di lingkungan E2E.");
  }
  const dbName = new URL(connectionString).pathname.replace(/^\//, "");
  if (dbName !== "produk_test" && !dbName.endsWith("_test")) {
    throw new Error(`Akses DB E2E ditolak untuk basis data non-uji: ${dbName}`);
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    if (kodeFaskes) {
      const res = await client.query<{ total: string }>(
        "SELECT COUNT(*)::text AS total FROM faskes WHERE kode_faskes = $1",
        [kodeFaskes]
      );
      return Number(res.rows[0]?.total ?? 0);
    }
    const res = await client.query<{ total: string }>(
      "SELECT COUNT(*)::text AS total FROM faskes"
    );
    return Number(res.rows[0]?.total ?? 0);
  } finally {
    await client.end();
  }
}

test.describe("Pengujian kontrol akses & Anti-IDOR lintas peran (E2E)", () => {
  test("GET /admin/faskes tanpa login dialihkan ke /login", async ({
    browser,
  }) => {
    const anonContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    try {
      const page = await anonContext.newPage();
      await page.goto("/admin/faskes");
      await expect(page).toHaveURL(/\/login(\?|$)/);
      await expect(
        page.getByRole("button", { name: "Masuk ke Sistem" })
      ).toBeVisible();
    } finally {
      await anonContext.close();
    }
  });

  test("POST /api/v1/faskes tanpa login mengembalikan 401 dan tidak menambah baris di basis data", async ({
    request,
  }) => {
    const kodeUjiAnon = "FK-ANON-BLOCKED-401";
    const jumlahSebelum = await hitungFaskesDiDbUji();

    const response = await request.post("/api/v1/faskes", {
      data: {
        kodeFaskes: kodeUjiAnon,
        nama: "Klinik Anonim Ilegal",
        tipe: "KLINIK_PRATAMA",
        alamat: "Jl. Tanpa Sesi No. 401",
        kota: "Yogyakarta",
        kontak: "0274-401401",
      },
    });

    expect(response.status()).toBe(401);

    const jumlahSesudah = await hitungFaskesDiDbUji();
    const jumlahKodeAnon = await hitungFaskesDiDbUji(kodeUjiAnon);
    expect(jumlahSesudah).toBe(jumlahSebelum);
    expect(jumlahKodeAnon).toBe(0);
  });

  test("GET /api/v1/pengguna sebagai pengguna1 mengembalikan 403 dan tidak memuat email", async ({
    playwright,
    baseURL,
  }) => {
    const apiContext = await playwright.request.newContext({
      baseURL,
      storageState: PENGGUNA1_AUTH,
    });
    try {
      const response = await apiContext.get("/api/v1/pengguna");
      expect(response.status()).toBe(403);

      const bodyText = await response.text();
      expect(bodyText.includes("admin@uji.local")).toBe(false);
      expect(bodyText.includes("pengguna2@uji.local")).toBe(false);
      expect(bodyText.includes("@uji.local")).toBe(false);
    } finally {
      await apiContext.dispose();
    }
  });

  test("GET /api/v1/items/FAS-9002 sebagai pengguna1 mengembalikan 404 dan tidak memuat judul item pengguna2", async ({
    playwright,
    baseURL,
  }) => {
    const apiContext = await playwright.request.newContext({
      baseURL,
      storageState: PENGGUNA1_AUTH,
    });
    try {
      const response = await apiContext.get("/api/v1/items/FAS-9002");
      expect(response.status()).toBe(404);

      const bodyText = await response.text();
      expect(bodyText.includes("Klinik Rahasia Pengguna Dua")).toBe(false);
      expect(bodyText.includes("FK-9002")).toBe(false);
    } finally {
      await apiContext.dispose();
    }
  });

  test("PATCH /api/v1/faskes/FAS-9001/quarantine sebagai pengguna1 mengembalikan 403 (BFLA Kill-Switch Admin)", async ({
    playwright,
    baseURL,
  }) => {
    const apiContext = await playwright.request.newContext({
      baseURL,
      storageState: PENGGUNA1_AUTH,
    });
    try {
      const response = await apiContext.patch(
        "/api/v1/faskes/FAS-9001/quarantine",
        {
          data: { status: "QUARANTINED", reason: "Uji BFLA non-admin" },
        }
      );
      expect(response.status()).toBe(403);
    } finally {
      await apiContext.dispose();
    }
  });

  test("GET /api/v1/pengguna sebagai admin mengembalikan 200 beserta daftar pengguna (kontrol positif)", async ({
    playwright,
    baseURL,
  }) => {
    const apiContext = await playwright.request.newContext({
      baseURL,
      storageState: ADMIN_AUTH,
    });
    try {
      const response = await apiContext.get("/api/v1/pengguna");
      expect(response.status()).toBe(200);

      const json = (await response.json()) as {
        data: Array<{ email: string; role: string }>;
      };
      const emails = json.data.map((u) => u.email).sort();
      expect(emails).toEqual([
        "admin@uji.local",
        "pengguna1@uji.local",
        "pengguna2@uji.local",
      ]);
    } finally {
      await apiContext.dispose();
    }
  });
});
