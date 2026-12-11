import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db/prisma";

const CLINICAL_SESSION_TTL_SECONDS = 60 * 60 * 4; // 4 jam (NIST SP 800-63B & ISO 27799)

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    password: {
      // Gunakan bcryptjs ($2b$10$) agar hemat RAM di VM/Docker (<4KB/hash vs ~32MB scrypt)
      // dan 100% kompatibel dengan OWASP Password Storage & bukti audit KKS.
      hash: async (password) => bcrypt.hash(password, 10),
      verify: async ({ hash, password }) => {
        if (!hash.startsWith("$2a$") && !hash.startsWith("$2b$")) {
          return false;
        }
        return bcrypt.compare(password, hash);
      },
    },
  },
  session: {
    expiresIn: CLINICAL_SESSION_TTL_SECONDS,
    updateAge: 60 * 30, // sliding refresh tiap 30 menit
  },
  user: {
    additionalFields: {
      username: {
        type: "string",
        required: false,
        input: false,
      },
      role: {
        type: ["pasien", "nakes", "staf", "admin"],
        defaultValue: "pasien",
        required: false,
        input: false,
      },
      status: {
        type: ["VERIFIED", "PENDING", "REJECTED", "SUSPENDED"],
        defaultValue: "PENDING",
        required: false,
        input: false,
      },
    },
  },
  plugins: [nextCookies()],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
