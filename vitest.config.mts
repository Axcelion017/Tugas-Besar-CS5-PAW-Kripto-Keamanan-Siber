import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";

const rootAlias = fileURLToPath(new URL(".", import.meta.url));
const serverOnlyNoop = fileURLToPath(
  new URL("./lib/server/server-only-noop.ts", import.meta.url)
);

export default defineConfig(({ mode }) => {
  const testEnv = loadEnv(mode || "test", process.cwd(), "");

  return {
    test: {
      unstubGlobals: true,
      coverage: {
        provider: "v8",
        include: [
          "lib/otorisasi.ts",
          "lib/auth/rateLimit.ts",
          "lib/validations/item.ts",
          "lib/validations/clinical.ts",
          "lib/layanan/item.ts",
          "app/dasbor/actions.ts",
        ],
        exclude: [
          "lib/db/prisma.ts",
          "lib/db/prisma-client.ts",
          "lib/auth.ts",
          "**/*.test.{ts,tsx}",
        ],
        reporter: ["text", "html"],
        thresholds: {
          lines: 70,
          branches: 60,
        },
      },
      projects: [
        {
          plugins: [react()],
          resolve: {
            tsconfigPaths: true,
            alias: {
              "@": rootAlias,
              "server-only": serverOnlyNoop,
            },
          },
          test: {
            name: "unit",
            environment: "jsdom",
            include: ["{lib,app,components}/**/*.test.{ts,tsx}"],
          },
        },
        {
          resolve: {
            tsconfigPaths: true,
            alias: {
              "@": rootAlias,
            },
          },
          test: {
            name: "integrasi",
            environment: "node",
            include: ["tests/integrasi/**/*.test.ts"],
            env: testEnv,
            setupFiles: ["./tests/setup-integrasi.ts"],
            fileParallelism: false,
          },
        },
      ],
    },
  };
});
