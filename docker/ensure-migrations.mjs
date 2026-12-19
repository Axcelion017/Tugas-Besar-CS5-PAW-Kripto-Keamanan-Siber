#!/usr/bin/env node
/**
 * Runner migrasi SQL idempoten untuk container produksi JagaMedis (non-root, zero devDependencies).
 * Menggunakan paket runtime `pg` yang sudah ada dan berkas `prisma/migrations/ * /migration.sql`
 * tanpa perlu menyimpan Prisma CLI di citra runner (menjaga hasil Trivy 0 CVE).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const MIGRATIONS_DIR = path.resolve(process.cwd(), "prisma", "migrations");

async function waitForDatabase(pool, maxRetries = 10, delayMs = 1500) {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (err) {
      if (attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function ensureMigrations() {
  if (!DATABASE_URL) {
    console.warn("[ensure-migrations] DATABASE_URL tidak disetel; melewati migrasi startup.");
    return;
  }

  if (!fs.existsSync(MIGRATIONS_DIR)) {
    console.warn("[ensure-migrations] Direktori prisma/migrations tidak ditemukan.");
    return;
  }

  const pool = new Pool({ connectionString: DATABASE_URL });
  try {
    await waitForDatabase(pool);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY NOT NULL,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      );
    `);

    const { rows } = await pool.query(
      `SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL`
    );
    const applied = new Set(rows.map((r) => r.migration_name));

    const migrationDirs = fs
      .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    let newlyApplied = 0;

    for (const dirName of migrationDirs) {
      if (applied.has(dirName)) continue;

      const sqlPath = path.join(MIGRATIONS_DIR, dirName, "migration.sql");
      if (!fs.existsSync(sqlPath)) continue;

      const sql = fs.readFileSync(sqlPath, "utf8");
      const checksum = crypto.createHash("sha256").update(sql).digest("hex");
      const client = await pool.connect();

      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          `INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "applied_steps_count")
           VALUES ($1, $2, now(), $3, 1)`,
          [crypto.randomUUID(), checksum, dirName]
        );
        await client.query("COMMIT");
        newlyApplied += 1;
        console.log(`[ensure-migrations] Applied migration: ${dirName}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    console.log(
      `[ensure-migrations] Skema PostgreSQL siap (${applied.size} sudah ada, ${newlyApplied} baru diterapkan).`
    );
  } finally {
    await pool.end();
  }
}

ensureMigrations().catch((err) => {
  console.error("[ensure-migrations] Gagal menerapkan migrasi startup:", err);
  process.exit(1);
});
