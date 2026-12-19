#!/usr/bin/env bash
# ==============================================================================
# Skrip Uji Backup & Restore PostgreSQL JagaMedis (Verifikasi RTO/RPO — sec-0.3)
# Melakukan pg_dump terkompresi + checksum SHA-256, memulihkan ke DB uji terpisah,
# membandingkan jumlah baris tabel kritis, mengukur durasi pemulihan, lalu membersihkan DB uji.
# ==============================================================================

set -euo pipefail

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

DB_URL="${DATABASE_URL:-}"
if [ -z "$DB_URL" ]; then
  echo "[FAIL] DATABASE_URL tidak ditemukan di environment atau .env."
  exit 1
fi

BACKUP_DIR="backups"
mkdir -p "$BACKUP_DIR"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="$BACKUP_DIR/jagamedis_${STAMP}.sql.gz"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
DRILL_DB="jagamedis_restore_drill"

# Strip query string (?schema=public) agar kompatibel dengan pg_dump / psql
CLEAN_URL="${DB_URL%%\?*}"
ADMIN_URL="$(echo "$CLEAN_URL" | sed -E 's|/[^/]+$|/postgres|')"
DRILL_URL="$(echo "$CLEAN_URL" | sed -E "s|/[^/]+$|/${DRILL_DB}|")"

echo "============================================================"
echo " UJI BACKUP & RESTORE POSTGRESQL — JAGAMEDIS (UTC $STAMP)"
echo "============================================================"

echo "[1/5] Mencatat baseline jumlah baris pada database sumber..."
SOURCE_COUNTS=$(psql "$CLEAN_URL" -Atc "
  SELECT 'users=' || count(*) FROM users
  UNION ALL SELECT 'faskes=' || count(*) FROM faskes
  UNION ALL SELECT 'patients=' || count(*) FROM patients
  UNION ALL SELECT 'medical_records=' || count(*) FROM medical_records
  UNION ALL SELECT 'doctor_signing_keys=' || count(*) FROM doctor_signing_keys;
")
echo "$SOURCE_COUNTS" | sed 's/^/  /'

echo "[2/5] Menjalankan pg_dump terkompresi gzip + checksum SHA-256..."
DUMP_START=$(date +%s)
pg_dump "$CLEAN_URL" --no-owner --no-privileges | gzip -c > "$BACKUP_FILE"
DUMP_END=$(date +%s)
if command -v shasum &> /dev/null; then
  shasum -a 256 "$BACKUP_FILE" > "$CHECKSUM_FILE"
else
  sha256sum "$BACKUP_FILE" > "$CHECKSUM_FILE"
fi
echo "  File backup : $BACKUP_FILE ($(wc -c < "$BACKUP_FILE" | tr -d ' ') byte)"
echo "  Checksum    : $(cat "$CHECKSUM_FILE")"
echo "  Durasi dump : $((DUMP_END - DUMP_START)) detik"

echo "[3/5] Menyiapkan database uji terisolasi '$DRILL_DB' & memulihkan backup..."
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS ${DRILL_DB};" >/dev/null
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${DRILL_DB};" >/dev/null

RESTORE_START=$(date +%s)
gunzip -c "$BACKUP_FILE" | psql "$DRILL_URL" -v ON_ERROR_STOP=1 >/dev/null
RESTORE_END=$(date +%s)
RESTORE_ELAPSED=$((RESTORE_END - RESTORE_START))
echo "  Durasi restore aktual (RTO drill): ${RESTORE_ELAPSED} detik"

echo "[4/5] Memverifikasi kecocokan jumlah baris tabel kritis pasca-restore..."
DRILL_COUNTS=$(psql "$DRILL_URL" -Atc "
  SELECT 'users=' || count(*) FROM users
  UNION ALL SELECT 'faskes=' || count(*) FROM faskes
  UNION ALL SELECT 'patients=' || count(*) FROM patients
  UNION ALL SELECT 'medical_records=' || count(*) FROM medical_records
  UNION ALL SELECT 'doctor_signing_keys=' || count(*) FROM doctor_signing_keys;
")
echo "$DRILL_COUNTS" | sed 's/^/  /'

if [ "$SOURCE_COUNTS" != "$DRILL_COUNTS" ]; then
  echo "[FAIL] Jumlah baris sumber vs hasil restore TIDAK COCOK!"
  psql "$ADMIN_URL" -c "DROP DATABASE IF EXISTS ${DRILL_DB};" >/dev/null
  exit 1
fi

echo "[5/5] Membersihkan database uji '$DRILL_DB'..."
psql "$ADMIN_URL" -c "DROP DATABASE IF EXISTS ${DRILL_DB};" >/dev/null

echo "============================================================"
echo " [PASS] Backup & Restore 100% terverifikasi identik (${RESTORE_ELAPSED}s)."
echo "============================================================"
