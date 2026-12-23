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
    "Penjaga integrasi: DATABASE_URL tidak terdefinisi. Pastikan .env.test tersedia dan mengarah ke basis data *_uji."
  );
}

let dbName = "";
try {
  dbName = new URL(rawDatabaseUrl).pathname.replace(/^\//, "");
} catch {
  throw new Error("Penjaga integrasi: Format DATABASE_URL tidak valid.");
}

if (!dbName.includes("_uji")) {
  throw new Error(
    `Penjaga integrasi menolak berjalan: nama basis data '${dbName}' tidak memuat '_uji'.`
  );
}

afterAll(async () => {
  const { prisma } = await import("@/lib/db/prisma");
  await prisma.$disconnect();
});
