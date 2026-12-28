import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(new URL("./lib/server/server-only-noop.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/integrasi/**/*.test.ts", "node_modules/**"],
    env: loadEnv(mode || "test", process.cwd(), ""),
    globalSetup: ["./tests/setup-legacy-global.ts"],
    fileParallelism: false,
    unstubGlobals: true,
  },
}));
