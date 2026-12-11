import "dotenv/config";
import { AccountStatus, PrismaClient, UserRole } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();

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
    const user = await prisma.user.update({
      where: { email },
      data: {
        role: UserRole.admin,
        status: AccountStatus.VERIFIED,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
      },
    });

    console.log("Berhasil mengubah peran menjadi admin (VERIFIED):", user);
  } catch (error) {
    console.error(`Gagal memperbarui peran untuk email "${email}":`, error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
