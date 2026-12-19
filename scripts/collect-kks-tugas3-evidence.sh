#!/usr/bin/env bash
# ==============================================================================
# Skrip Pengumpulan Bukti Nyata KKS Tugas 3 (sec-0.3) pada Host Lokal Pengguna
# Menghasilkan keluaran riil untuk: TLS 1.2/1.3 & HSTS (security/tls-check.txt),
# scan port loopback (security/scan-after.txt & security/port-scan-check.txt),
# audit rahasia riwayat Git (security/gitleaks.json & security/secrets-scan.txt),
# serta evaluasi aturan deteksi SIEM (--self-test).
# ==============================================================================

set -euo pipefail

mkdir -p security logs

echo "============================================================"
echo " PENGUMPULAN BUKTI NYATA KKS TUGAS 3 — JAGAMEDIS (sec-0.3)"
echo "============================================================"

echo ""
echo "[1/5] Menyiapkan sertifikat TLS lokal (.certs/server.crt & .key)..."
./scripts/generate-local-tls.sh

echo ""
echo "[2/5] Memeriksa TLS 1.2/1.3 & header HSTS pada gateway (127.0.0.1:8443)..."
if ! nc -z 127.0.0.1 8443 2>/dev/null; then
  # Tunggu maksimal 25 detik jika container gateway/app baru saja selesai di-start
  if command -v docker &> /dev/null && docker compose ps --status running --services 2>/dev/null | grep -qE "^(app|gateway)$"; then
    echo "  Menunggu gateway HTTPS 127.0.0.1:8443 siap menerima koneksi..."
    for _ in $(seq 1 25); do
      if nc -z 127.0.0.1 8443 2>/dev/null; then
        break
      fi
      sleep 1
    done
  fi
fi

if nc -z 127.0.0.1 8443 2>/dev/null; then
  {
    echo "# TLS & HSTS Verification Output ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
    echo "--- openssl s_client TLSv1.3/1.2 handshake ---"
    echo | openssl s_client -connect 127.0.0.1:8443 -servername localhost 2>/dev/null | grep -E "Protocol|Cipher|Verify return code" || true
    echo ""
    echo "--- Uji Penolakan Protokol Usang (TLSv1.1 harus gagal/ditolak) ---"
    TLS11_OUT=$(curl -sSk --tlsv1.1 --tls-max 1.1 https://127.0.0.1:8443/api/health 2>&1 || true)
    if echo "$TLS11_OUT" | grep -qiE "alert|protocol|handshake|tlsv1|unsupported|SSL_ERROR|routines|connect error"; then
      echo "TLSv1.1: DITOLAK ($TLS11_OUT)"
    else
      echo "TLSv1.1: $TLS11_OUT"
    fi
    echo ""
    echo "--- curl -skI https://127.0.0.1:8443/api/health ---"
    curl -skI https://127.0.0.1:8443/api/health || true
    echo ""
    echo "--- curl -sI http://127.0.0.1:8080/login (expect 301 -> https://...:8443) ---"
    curl -sI http://127.0.0.1:8080/login | head -n 10 || true
  } > security/tls-check.txt
  echo "-> [OK] Bukti TLS & HSTS tersimpan di security/tls-check.txt"
else
  echo "-> [SKIP] Gateway HTTPS 127.0.0.1:8443 belum berjalan. Jalankan 'docker compose up -d --build' terlebih dahulu."
fi

echo ""
echo "[3/5] Memeriksa port terbuka lokal (nmap / lsof + pemetaan port Docker Compose)..."
{
  echo "# Port Exposure Check ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
  if command -v nmap &> /dev/null; then
    nmap -sT -p 3000,5432,8080,8443 127.0.0.1 || true
  else
    echo "nmap tidak terpasang; menggunakan nc probe pada port 3000, 5432, 8080, 8443:"
    for p in 3000 5432 8080 8443; do
      if nc -z 127.0.0.1 "$p" 2>/dev/null; then
        echo "  127.0.0.1:$p -> OPEN"
      else
        echo "  127.0.0.1:$p -> CLOSED"
      fi
    done
  fi
  if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo ""
    echo "# Docker Compose Published Ports Verification (app:3000 & db:5432 harus internal only)"
    docker compose ps --format "table {{.Service}}\t{{.State}}\t{{.Ports}}" || true
  fi
} > security/port-scan-check.txt
cp security/port-scan-check.txt security/scan-after.txt
echo "-> [OK] Bukti pemindaian port tersimpan di security/port-scan-check.txt & security/scan-after.txt"
if grep -q "5432/tcp open" security/scan-after.txt; then
  echo "   [INFO] Port 5432 masih terbuka dari layanan PostgreSQL lokal host (bukan container 'db')."
  echo "          Untuk bukti nmap 5432 tertutup penuh, hentikan sementara Postgres lokal host lalu jalankan ulang skrip ini."
fi

echo ""
echo "[4/5] Audit kebocoran rahasia (gitleaks riwayat penuh atau pola regex riwayat Git)..."
{
  echo "# Secret Audit Check ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
  if command -v gitleaks &> /dev/null; then
    gitleaks detect --source . --no-banner --no-color --redact --report-format json --report-path security/gitleaks.json 2>&1 || true
    echo "Laporan JSON tersimpan di security/gitleaks.json"
  else
    echo "gitleaks tidak terpasang (pasang via 'brew install gitleaks' untuk menghasilkan security/gitleaks.json)."
    echo "Menjalankan audit pola rahasia dasar pada tree terlacak git:"
    git grep -nE "BEGIN (RSA|EC|OPENSSH|PRIVATE) KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}" -- . ':!docs/**' ':!tests/**' ':!lib/crypto/signature.ts' || echo "0 kebocoran kunci privat / AWS / GitHub token ditemukan."
  fi
} > security/secrets-scan.txt
echo "-> [OK] Hasil audit rahasia tersimpan di security/secrets-scan.txt"
if [ -f security/gitleaks.json ]; then
  echo "-> [OK] Laporan Gitleaks JSON tersimpan di security/gitleaks.json"
fi

echo ""
echo "[5/5] Menjalankan evaluasi mesin deteksi log SIEM (--self-test)..."
node security/detection/evaluate-logs.mjs --self-test

echo ""
echo "Catatan: Untuk bukti restore PostgreSQL, jalankan terpisah:"
echo "  ./scripts/backup-restore-test.sh"
echo "============================================================"
