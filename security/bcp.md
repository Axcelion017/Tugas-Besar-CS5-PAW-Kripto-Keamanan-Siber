# Rencana Keberlangsungan Bisnis & Pemulihan Bencana (BCP / DRP) — JagaMedis (`sec-0.3`)

## 1. Tujuan Pemulihan (RTO & RPO)

| Komponen Layanan | Prioritas Klinis | Target RTO (*Recovery Time Objective*) | Target RPO (*Recovery Point Objective*) | Mekanisme Kontinuitas |
| :--- | :--- | :--- | :--- | :--- |
| **Akses Baca/Tulis RME Offline di Stasiun Dokter (PWA)** | Tier-0 (Kritis) | **0 detik** (beroperasi luring otomatis) | **0 transaksi** (IndexedDB Outbox lokal) | Service Worker (`public/sw.js`) + IndexedDB (`resilio_offline_db`) terenkripsi AEAD; disinkronkan via `POST /api/v1/sync/outbox` saat pulih |
| **Aplikasi Web & Gateway HTTPS (`gateway` + `app`)** | Tier-1 (Tinggi) | **<= 5 menit** | **0** (*stateless* container) | Rebuild/redeploy image terverifikasi Trivy 0 CVE (`docker compose up -d`) + cert TLS |
| **Basis Data PostgreSQL 17 (`db`)** | Tier-1 (Tinggi) | **<= 15 menit** | **<= 24 jam** (snapshot harian; `<= 1 jam` bila WAL archiving aktif di produksi) | Pemulihan `pg_dump` `.sql.gz` terverifikasi SHA-256 (`scripts/backup-restore-test.sh`) |
| **Direktori Master Faskes & Layanan Cuaca Eksternal** | Tier-2 (Sedang) | **<= 30 menit** | **<= 24 jam** | Fallback graceful UI saat Open-Meteo tidak tersedia (`HTTP 503` terisolasi, tidak mematikan HIS) |

## 2. Skenario Gangguan & Strategi Kontinuitas
1. **Pemutusan Internet di Faskes 3T**: Dokter tetap memeriksa pasien menggunakan PWA *Offline-First*. Payload SOAP dienkripsi lokal (`HKDF + AES-256-GCM + HMAC`), disimpan di IndexedDB outbox, dan disinkronkan saat koneksi kembali.
2. **Insiden Ransomware pada 1 Faskes**: Admin mengisolasi faskes terinfeksi melalui Kill-Switch (`QUARANTINED`) sehingga faskes lain di jaringan nasional tetap beroperasi normal tanpa kontaminasi silang.
3. **Kegagalan Host / Korupsi PostgreSQL**: Tim infrastruktur memprovisikan ulang VM Ubuntu terkeraskan (`scripts/setup-vm.sh` + `scripts/harden-os.sh`), menjalankan kontainer non-root, dan memulihkan dump PostgreSQL terakhir terverifikasi checksum SHA-256.

## 3. Peran & Eskalasi Komunikasi
- **Incident Commander (Admin Regulator / Lead DevSecOps)**: Keputusan aktivasi Kill-Switch, pemulihan DB, dan pelaporan UU PDP Pasal 46 (<= 3x24 jam).
- **Clinical Liaison (Kepala Rekam Medis / DPJP)**: Validasi kelengkapan data klinis pasca-pemulihan dan koordinasi prosedur darurat IGD (*Break-Glass*).
- **Jadwal Pengujian BCP**: Uji restore otomatis (`./scripts/backup-restore-test.sh`) setiap bulan dan latihan *tabletop exercise* setiap semester.
