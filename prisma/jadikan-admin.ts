import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

async function main() {
  const email = process.argv[2]?.trim();

  if (!email) {
    console.error("Pemakaian: npx tsx prisma/jadikan-admin.ts <email>");
    process.exit(1);
  }

  const connectionString =
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/resilio_health?schema=public";

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const user = await prisma.authUser.update({
      where: { email },
      data: { role: "ADMIN" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    console.log("Berhasil mengubah peran menjadi ADMIN:", user);
  } catch (error) {
    console.error(`Gagal memperbarui peran untuk email "${email}":`, error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
