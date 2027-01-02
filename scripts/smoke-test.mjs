#!/usr/bin/env node
/**
 * Smoke test 1-perintah untuk memverifikasi deployment JagaMedis (lokal maupun HTTPS publik).
 *
 * Contoh pemakaian:
 *   node scripts/smoke-test.mjs http://localhost:3000
 *   node scripts/smoke-test.mjs https://jagamedis.vercel.app
 *   NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/smoke-test.mjs https://127.0.0.1:8443
 */

const baseUrl = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
const isHttps = baseUrl.startsWith("https://");

const REQUIRED_HEADERS = [
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "x-dns-prefetch-control",
];

let failed = 0;

function pass(label, detail = "") {
  console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ""}`);
}

function fail(label, detail = "") {
  failed += 1;
  console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
}

async function checkEndpoint(name, path, expectedStatus, validator) {
  const url = `${baseUrl}${path}`;
  try {
    const res = await fetch(url, { redirect: "manual" });
    const okStatus = Array.isArray(expectedStatus)
      ? expectedStatus.includes(res.status)
      : res.status === expectedStatus;

    if (!okStatus) {
      fail(name, `HTTP ${res.status} (harapan: ${expectedStatus}) pada ${path}`);
      return;
    }

    if (validator) {
      const verdict = await validator(res);
      if (verdict !== true) {
        fail(name, verdict);
        return;
      }
    }

    pass(name, `HTTP ${res.status} (${path})`);
  } catch (err) {
    fail(name, err instanceof Error ? err.message : String(err));
  }
}

async function main() {
  console.log("============================================================");
  console.log(` JAGAMEDIS SMOKE TEST — Target: ${baseUrl}`);
  console.log("============================================================");

  // 1. Health check + 6 security headers + anti x-powered-by + HSTS (jika HTTPS)
  await checkEndpoint("Health & Security Headers", "/api/health", 200, async (res) => {
    const missing = REQUIRED_HEADERS.filter((h) => !res.headers.get(h));
    if (missing.length > 0) {
      return `Header keamanan hilang: ${missing.join(", ")}`;
    }
    if (res.headers.get("x-powered-by")) {
      return `Header fingerprint x-powered-by bocor: ${res.headers.get("x-powered-by")}`;
    }
    if (isHttps && !res.headers.get("strict-transport-security")) {
      return "Header Strict-Transport-Security (HSTS) tidak aktif pada target HTTPS";
    }
    const body = await res.json().catch(() => null);
    if (!body || body.status !== "ok") {
      return `Payload /api/health tidak valid: ${JSON.stringify(body)}`;
    }
    return true;
  });

  // 2. Halaman publik & katalog faskes
  await checkEndpoint("Landing Page", "/", 200);
  await checkEndpoint("Login Page", "/login", 200);
  await checkEndpoint("Faskes REST API v1", "/api/v1/faskes", 200, async (res) => {
    const body = await res.json().catch(() => null);
    return Array.isArray(body?.data) ? true : "Respons /api/v1/faskes tidak memuat array data";
  });

  // 3. OpenAPI 3.1.0 Spec
  await checkEndpoint("OpenAPI 3.1.0 Spec", "/api/v1/openapi.json", 200, async (res) => {
    const body = await res.json().catch(() => null);
    return body?.openapi === "3.1.0"
      ? true
      : `Versi OpenAPI tidak sesuai: ${body?.openapi ?? "kosong"}`;
  });

  // 4. Proteksi Zero-Trust (wajib 401 tanpa sesi)
  await checkEndpoint("Zero-Trust Guard /api/v1/medical-records", "/api/v1/medical-records", 401);
  await checkEndpoint("Zero-Trust Guard /api/v1/audit-logs", "/api/v1/audit-logs", 401);
  await checkEndpoint("Zero-Trust Guard /api/v1/pengguna", "/api/v1/pengguna", 401);

  // 5. Proxy cuaca server-only (200 atau 503 degradasi anggun)
  await checkEndpoint("Weather Proxy /api/v1/cuaca", "/api/v1/cuaca", [200, 503]);

  console.log("============================================================");
  if (failed > 0) {
    console.error(`SMOKE TEST GAGAL: ${failed} pemeriksaan tidak lulus.`);
    process.exit(1);
  }
  console.log("SMOKE TEST LULUS 100% — Deployment siap digunakan.");
}

void main();
