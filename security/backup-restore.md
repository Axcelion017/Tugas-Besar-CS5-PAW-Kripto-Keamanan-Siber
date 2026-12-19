# Prosedur & Uji Backup–Restore Basis Data — JagaMedis (`sec-0.3`)

## 1. Strategi Backup & Retensi (Aturan 3-2-1)
- **Frekuensi**: Snapshot `pg_dump` terkompresi (`gzip`) harian pukul `02:00 UTC` + pre-migration backup sebelum setiap perubahan skema Prisma.
- **Integritas Backup**: Setiap berkas `.sql.gz` disertai berkas digest `.sha256` untuk mendeteksi korupsi bit sebelum pemulihan.
- **Kerahasiaan Backup**: Payload klinis di dalam `medical_records` & `medical_images` sudah terenkripsi `AES-256-GCM` + `HKDF`, dan kunci privat `doctor_signing_keys` sudah terbungkus `KEK` (`SIGNING_KEY_WRAP_SECRET` tidak berada di dalam dump PostgreSQL). Untuk penyimpanan off-site produksi, arsip `.sql.gz` dibungkus enkripsi tambahan (`age` / `gpg`).
- **Pengecualian Repositori**: Direktori lokal `backups/` terdaftar di `.gitignore` dan `.dockerignore`.

## 2. Skrip Otomatis Uji Backup & Restore
Skrip siap-jalan tersedia di [`scripts/backup-restore-test.sh`](../scripts/backup-restore-test.sh):
1. Mencatat baseline jumlah baris 5 tabel kritis (`users`, `faskes`, `patients`, `medical_records`, `doctor_signing_keys`).
2. Menjalankan `pg_dump --no-owner --no-privileges | gzip` ke `backups/jagamedis_<UTC>.sql.gz` beserta `shasum -a 256`.
3. Membuat database uji sementara `jagamedis_restore_drill` dan memulihkan arsip ke dalamnya sambil mengukur durasi pemulihan (RTO aktual).
4. Membandingkan jumlah baris 5 tabel kritis antara sumber dan hasil restore (wajib 100% identik).
5. Menghapus database uji sementara agar server bersih.

## 3. Bukti Eksekusi Uji Restore Aktual (Host Lokal — 17 Desember 2026)

Dieksekusi langsung melalui `./scripts/backup-restore-test.sh` pada PostgreSQL 17 lokal:

- **Tanggal Uji (UTC)**: `2026-12-17T14:29:51Z`
- **Ukuran Berkas & Checksum SHA-256**:
  - `backups/jagamedis_20261217T142951Z.sql.gz` (`32137` byte)
  - SHA-256: `d4264110060a96823d5f7294496873bb50060bff9713ac0f757b42fe5098a7a9`
- **Durasi Restore Aktual (RTO Drill)**: **`< 1 detik (0s)`** (target BCP `RTO <= 15 menit` — terpenuhi)
- **Verifikasi Baris 5 Tabel Kritis (`resilio_health` vs `jagamedis_restore_drill`)**: **100% Identik — `[PASS]`**
  - `users=13`, `faskes=6`, `patients=4`, `medical_records=6`, `doctor_signing_keys=4`
  - Database uji sementara `jagamedis_restore_drill` dibersihkan otomatis pasca-verifikasi.
