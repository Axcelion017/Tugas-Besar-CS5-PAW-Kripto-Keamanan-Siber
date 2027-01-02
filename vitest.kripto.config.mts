import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Konfigurasi khusus pengujian kriptografi 100% offline (tanpa membutuhkan PostgreSQL)
// Memenuhi Rubrik Kriptografi F4: dapat dijalankan dari klon bersih tag v1.0 via `npm run test:kripto`
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./lib/server/server-only-noop.ts", import.meta.url)
      ),
    },
  },
  test: {
    environment: "node",
    include: [
      "tests/crypto.test.ts",
      "tests/public-key-crypto.test.ts",
      "tests/crypto-evaluation.test.ts",
    ],
    fileParallelism: false,
    unstubGlobals: true,
  },
});
