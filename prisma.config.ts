import { defineConfig } from "prisma/config";

try {
  process.loadEnvFile?.();
} catch {
  // .env lokal opsional; pada CI/Vercel/Docker variabel sudah tersedia di process.env
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/resilio_health?schema=public",
  },
});
