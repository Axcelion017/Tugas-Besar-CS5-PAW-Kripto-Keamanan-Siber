#!/usr/bin/env node
/**
 * Pemeriksa Header Keamanan HTTP (OWASP A02:2025 — Security Misconfiguration)
 * Pemakaian: node scripts/cek-header.mjs [url]
 */

const targetUrl = process.argv[2] || "http://localhost:3000";

const HEADER_WAJIB = [
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "x-dns-prefetch-control",
];

const HEADER_DIHINDARI = ["x-powered-by"];

async function main() {
  const res = await fetch(targetUrl, { redirect: "manual" });

  console.log(`Target : ${targetUrl}`);
  console.log(`Status : ${res.status} ${res.statusText}`);
  console.log("--- Header Keamanan Wajib ---");

  let kurang = 0;
  for (const nama of HEADER_WAJIB) {
    const nilai = res.headers.get(nama);
    if (nilai) {
      console.log(`[ADA]       ${nama}: ${nilai}`);
    } else {
      kurang += 1;
      console.log(`[TIDAK ADA] ${nama}`);
    }
  }

  console.log("--- Header Kebocoran Fingerprint ---");
  let bocor = 0;
  for (const nama of HEADER_DIHINDARI) {
    const nilai = res.headers.get(nama);
    if (nilai) {
      bocor += 1;
      console.log(`[BOCOR]     ${nama}: ${nilai}`);
    } else {
      console.log(`[BERSIH]    ${nama}: (tidak dikirim)`);
    }
  }

  const hsts = res.headers.get("strict-transport-security");
  console.log("--- Catatan TLS / HSTS ---");
  console.log(
    hsts
      ? `[ADA]       strict-transport-security: ${hsts}`
      : "[INFO]      strict-transport-security: tidak aktif pada HTTP localhost (wajib aktif di reverse proxy HTTPS produksi)"
  );

  console.log("--- Ringkasan ---");
  console.log(`Header wajib terpasang : ${HEADER_WAJIB.length - kurang}/${HEADER_WAJIB.length}`);
  console.log(`Header fingerprint     : ${bocor === 0 ? "BERSIH" : `${bocor} bocor`}`);

  if (kurang > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`Gagal memeriksa header pada ${targetUrl}:`, err.message);
  process.exit(1);
});
