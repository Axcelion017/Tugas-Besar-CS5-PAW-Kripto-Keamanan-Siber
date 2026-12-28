import { execFileSync } from "node:child_process";
import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";

const { Client } = pg;

/**
 * Global setup untuk suite Vitest legacy (`npm run test:legacy`).
 * Memastikan DATABASE_URL berasal dari `.env.test` dan menunjuk ke basis data `produk_test`
 * (atau berakhiran `_test`), membersihkan baris sisa uji sebelumnya, lalu menjalankan
 * migrasi + seed utama (`prisma/seed.ts`) agar seluruh 20 berkas legacy selalu hijau
 * meskipun dijalankan tepat setelah `npm run test:run` atau `npm run db:uji`.
 */
export default async function setupLegacyTestDatabase() {
  dotenv.config({
    path: path.resolve(process.cwd(), ".env.test"),
    override: true,
  });

  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error(
      "setup-legacy-global: DATABASE_URL tidak terdefinisi pada .env.test."
    );
  }

  let dbName = "";
  try {
    dbName = new URL(rawUrl).pathname.replace(/^\//, "");
  } catch {
    throw new Error("setup-legacy-global: Format DATABASE_URL tidak valid.");
  }

  if (dbName !== "produk_test" && !dbName.endsWith("_test")) {
    throw new Error(
      `SAFETY ABORT (setup-legacy-global): Pengujian legacy wajib memakai produk_test (atau *_test), bukan '${dbName}'.`
    );
  }

  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: process.env,
    stdio: "inherit",
  });

  const client = new Client({ connectionString: rawUrl });
  await client.connect();
  try {
    await client.query(`
      TRUNCATE TABLE
        "security_audit_logs",
        "medical_images",
        "medical_records",
        "triage_assessments",
        "access_grants",
        "active_encounters",
        "referrals",
        "appointments",
        "doctor_signing_keys",
        "kyc_submissions",
        "kyd_submissions",
        "trouble_tickets",
        "family_members",
        "patients",
        "doctors",
        "staff_members",
        "faskes",
        "sessions",
        "accounts",
        "verifications",
        "users"
      RESTART IDENTITY CASCADE;
    `);
  } finally {
    await client.end();
  }

  execFileSync("npx", ["tsx", "prisma/seed.ts"], {
    env: process.env,
    stdio: "inherit",
  });
}
