#!/usr/bin/env bash
# ==============================================================================
# Skrip Pembangkitan Sertifikat TLS Lokal (SAN: localhost, 127.0.0.1)
# Untuk Reverse Proxy Gateway JagaMedis (KKS Tugas 3 — sec-0.3)
# Sertifikat disimpan di ./.certs/ (dikecualikan di .gitignore & .dockerignore)
# ==============================================================================

set -euo pipefail

CERT_DIR=".certs"
mkdir -p "$CERT_DIR"

if [ -f "$CERT_DIR/server.crt" ] && [ -f "$CERT_DIR/server.key" ] && [ "${1:-}" != "--force" ]; then
  echo "[OK] Sertifikat TLS lokal sudah tersedia di $CERT_DIR/server.crt (pakai --force untuk regenerasi)."
  exit 0
fi

echo "-> Membangkitkan pasangan kunci RSA-2048 & sertifikat X.509 lokal (SAN: localhost, 127.0.0.1)..."
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.crt" \
  -subj "/C=ID/ST=DI Yogyakarta/L=Sleman/O=JagaMedis HIS/OU=Security Lab/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  2>/dev/null

# Nginx unprivileged berjalan dengan UID 101; key tetap dibatasi (0644 di host volume read-only lokal)
chmod 644 "$CERT_DIR/server.crt" "$CERT_DIR/server.key"

echo "[OK] Sertifikat TLS berhasil dibuat:"
openssl x509 -in "$CERT_DIR/server.crt" -noout -subject -dates -ext subjectAltName
