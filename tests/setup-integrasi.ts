import { afterAll, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
    set: () => {},
    delete: () => {},
    getAll: () => [],
  })),
  headers: vi.fn(async () => new Headers()),
}));

const rawDatabaseUrl = process.env.DATABASE_URL?.trim();
if (!rawDatabaseUrl) {
  throw new Error(
    "Penjaga integrasi: DATABASE_URL tidak terdefinisi. Pastikan .env.test tersedia dan mengarah ke basis data produk_test."
  );
}

let dbName = "";
try {
  dbName = new URL(rawDatabaseUrl).pathname.replace(/^\//, "");
} catch {
  throw new Error("Penjaga integrasi: Format DATABASE_URL tidak valid.");
}

if (dbName !== "produk_test" && !dbName.endsWith("_test")) {
  throw new Error(
    `Penjaga integrasi menolak berjalan: nama basis data '${dbName}' wajib 'produk_test' (atau berakhiran '_test').`
  );
}

afterAll(async () => {
  const { prisma } = await import("@/lib/db/prisma");
  await prisma.$disconnect();
});
