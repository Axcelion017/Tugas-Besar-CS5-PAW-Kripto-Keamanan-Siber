#!/usr/bin/env bash
# ==============================================================================
# Simulator Serangan Terulang JagaMedis (KKS Tugas 3 — sec-0.3)
# Mengirimkan 3 pola serangan terkontrol terhadap server lokal:
#   1. Brute-force login -> memicu HTTP 401 (5x) lalu HTTP 429 & RULE-01
#   2. Akses tidak terautentikasi ke endpoint RME/Admin -> memicu HTTP 401
#   3. Verifikasi header keamanan & HSTS
# ==============================================================================

set -euo pipefail

if [ -n "${BASE_URL:-}" ]; then
  TARGET_URL="$BASE_URL"
  CURL_OPTS="-sk"
else
  if ! nc -z 127.0.0.1 8443 2>/dev/null && command -v docker &> /dev/null && docker compose ps --status running --services 2>/dev/null | grep -qE "^(app|gateway)$"; then
    for _ in $(seq 1 15); do
      if nc -z 127.0.0.1 8443 2>/dev/null; then
        break
      fi
      sleep 1
    done
  fi

  if nc -z 127.0.0.1 8443 2>/dev/null; then
    TARGET_URL="https://127.0.0.1:8443"
    CURL_OPTS="-sk"
  elif nc -z 127.0.0.1 3000 2>/dev/null; then
    TARGET_URL="http://127.0.0.1:3000"
    CURL_OPTS="-s"
    echo "[INFO] Gateway HTTPS Docker (127.0.0.1:8443) belum berjalan; beralih otomatis ke server aktif $TARGET_URL."
  else
    echo "[SKIP] Server belum aktif di 127.0.0.1:8443 (Docker) maupun 127.0.0.1:3000 (npm run dev)."
    echo "       Nyalakan Docker Desktop lalu jalankan 'docker compose up -d --build', atau jalankan 'npm run dev'."
    exit 0
  fi
fi

echo "============================================================"
echo " SIMULASI SERANGAN TERKONTROL — JAGAMEDIS ($TARGET_URL)"
echo "============================================================"

echo ""
echo "[1/3] Simulasi Brute-Force Login (7 percobaan salah -> harapan: 5x 401 lalu 2x 429)..."
for i in 1 2 3 4 5 6 7; do
  CODE=$(curl $CURL_OPTS -o /dev/null -w "%{http_code}" \
    -X POST "$TARGET_URL/api/auth/sign-in/email" \
    -H "Content-Type: application/json" \
    -H "Origin: $TARGET_URL" \
    -d '{"email":"admin@jagamedis.id","password":"WrongPasswordAttempt!"}' || echo "000")
  echo "  Percobaan #$i -> HTTP $CODE"
done

echo ""
echo "[2/3] Simulasi Akses Tanpa Sesi ke Endpoint Klinis & SIEM (harapan: 401)..."
for ep in "/api/v1/medical-records" "/api/v1/audit-logs" "/api/v1/pengguna"; do
  CODE=$(curl $CURL_OPTS -o /dev/null -w "%{http_code}" "$TARGET_URL$ep" || echo "000")
  echo "  GET $ep -> HTTP $CODE"
done

echo ""
echo "[3/3] Verifikasi Header Keamanan & HSTS pada $TARGET_URL/api/health..."
curl $CURL_OPTS -I "$TARGET_URL/api/health" 2>/dev/null | grep -iE "HTTP/|strict-transport-security|x-frame-options|x-content-type-options|content-security-policy" || true

echo ""
echo "Selesai. Jalankan evaluasi log SIEM:"
echo "  node security/detection/evaluate-logs.mjs --self-test"
echo "============================================================"
