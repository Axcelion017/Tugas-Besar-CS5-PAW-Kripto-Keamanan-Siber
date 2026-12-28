import fs from "node:fs";
import path from "node:path";

const envTestPath = path.resolve(process.cwd(), ".env.test");
if (!fs.existsSync(envTestPath)) {
  console.error("GAGAL: Berkas .env.test tidak ditemukan. Pengujian dibatalkan demi keamanan basis data.");
  process.exit(1);
}

const rawDatabaseUrl = process.env.DATABASE_URL?.trim();
if (!rawDatabaseUrl) {
  console.error("GAGAL: Variabel DATABASE_URL tidak terdefinisi pada lingkungan uji.");
  process.exit(1);
}

let dbName = "";
try {
  const parsed = new URL(rawDatabaseUrl);
  dbName = parsed.pathname.replace(/^\//, "");
} catch {
  console.error("GAGAL: Format DATABASE_URL tidak valid.");
  process.exit(1);
}

if (!dbName || (dbName !== "produk_test" && !dbName.endsWith("_test"))) {
  console.error(
    "GAGAL: Nama basis data pada DATABASE_URL wajib 'produk_test' (atau berakhiran '_test'). Reset/seed dibatalkan untuk melindungi basis data pengembangan."
  );
  process.exit(1);
}

console.log(`OK: Basis data uji terverifikasi (${dbName}).`);
