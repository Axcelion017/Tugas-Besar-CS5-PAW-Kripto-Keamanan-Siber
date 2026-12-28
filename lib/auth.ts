import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db/prisma";

const CLINICAL_SESSION_TTL_SECONDS = 60 * 60 * 4; // 4 jam (NIST SP 800-63B & ISO 27799)
const IS_NEXT_BUILD_PHASE = process.env.NEXT_PHASE === "phase-production-build";

const DEFAULT_TRUSTED_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3100",
  "http://127.0.0.1:3100",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "https://localhost:8443",
  "https://127.0.0.1:8443",
];

function normalizeOrigin(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, "");
  }
  return `https://${trimmed.replace(/\/+$/, "")}`;
}

const vercelProductionOrigin = normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
const vercelDeploymentOrigin = normalizeOrigin(process.env.VERCEL_URL);
const configuredBaseUrl =
  normalizeOrigin(process.env.BETTER_AUTH_URL) ||
  vercelProductionOrigin ||
  vercelDeploymentOrigin;

const extraTrustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS || "")
  .split(",")
  .map((item) => normalizeOrigin(item))
  .filter((item): item is string => Boolean(item));

const trustedOrigins = Array.from(
  new Set(
    [
      ...DEFAULT_TRUSTED_ORIGINS,
      configuredBaseUrl,
      vercelProductionOrigin,
      vercelDeploymentOrigin,
      ...extraTrustedOrigins,
    ].filter((origin): origin is string => Boolean(origin))
  )
);

export const auth = betterAuth({
  baseURL: configuredBaseUrl || "http://localhost:3000",
  secret:
    process.env.BETTER_AUTH_SECRET ||
    (IS_NEXT_BUILD_PHASE
      ? "jagamedis-next-build-phase-placeholder-not-used-at-runtime"
      : undefined),
  trustedOrigins,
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
