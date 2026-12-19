# Laporan Latihan Tabletop Incident Response — JagaMedis (`sec-0.3`)

- **Tanggal Latihan**: 17 Desember 2026 (Sesi Simulasi KKS Tugas 3)
- **Peserta**: Incident Commander / Developer JagaMedis (peran gabungan Admin Regulator, Dokter DPJP, & Staf Admisi)
- **Skenario**: **Kompromi Stasiun Kerja Dokter + Pemalsuan Rujukan & Percobaan Enumerasi BOLA Lintas Pasien**
- **Playbook yang Diuji**: [`PB-02`](./playbooks/PB-02-bola-idor-and-brute-force.md) & [`PB-03`](./playbooks/PB-03-hmac-tamper-and-key-compromise.md)

---

## 1. Kronologi Simulasi (Timeline UTC)

| Waktu (UTC) | Suntikan Skenario (*Inject*) | Respon Sistem & Keputusan Tim | Status |
| :--- | :--- | :--- | :--- |
| `T+00m` (`08:10Z`) | IP eksternal `198.51.100.77` mengirim 5 percobaan login gagal ke `/api/v1/auth/session`. | Rate limiter mengembalikan HTTP `429` + `Retry-After`; `RULE-01` memicu alert `HIGH`. Tim memverifikasi tidak ada sesi aktif dari IP tersebut. | Berhasil |
| `T+02m` (`08:12Z`) | Akun terautentikasi `P-102` melakukan enumerasi 3 berkas RME pasien lain (`REC-001`..`REC-003`). | Anti-BOLA menolak `403 Forbidden` dan mencatat `IDOR_BLOCKED`; `RULE-02` (post-tuning `>=3`) memicu alert `CRITICAL`. Tim memutuskan isolasi akun `SUSPENDED` + hapus sesi. | Berhasil |
| `T+05m` (`08:15Z`) | Staf Admisi RS Tujuan memverifikasi rujukan `REF-2026-001` yang isinya dimanipulasi 1 field. | `verifyClinicalArtifactSignature()` menolak Fail-Closed (`REJECTED_CRYPTO_INVALID`), mencatat `SIGNATURE_INVALID`, dan `RULE-03` langsung memicu alert `CRITICAL`. | Berhasil |
| `T+08m` (`08:18Z`) | Investigasi menemukan indikasi kompromi sesi stasiun kerja dokter sejak `08:05Z`. | Tim mengeksekusi `PB-03`: mencabut kunci `Ed25519` dokter dengan `mode: COMPROMISED` & `compromisedAt: 08:05Z`, memastikan RME sebelum `08:05Z` tetap valid historis, lalu menerbitkan kunci baru `v+1`. | Berhasil |
| `T+12m` (`08:22Z`) | Simulasi kerusakan data lanjutan membutuhkan verifikasi kesiapan restore. | Tim merujuk prosedur `scripts/backup-restore-test.sh` (target `RTO <= 15 menit`) dan ekspor log SIEM bertanda digest `integrityDigestSha256`. | Berhasil |

---

## 2. Evaluasi Ketercapaian Target RTO & RPO (`security/bcp.md`)

Mengacu pada target kesinambungan layanan di [`security/bcp.md`](./bcp.md) dan hasil uji pemulihan nyata di [`security/backup-restore.md`](./backup-restore.md):

| Layanan / Komponen Kritis | Target RTO (`bcp.md`) | Capaian Simulasi / Uji Aktual | Target RPO (`bcp.md`) | Capaian Aktual | Status Ketercapaian |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Deteksi & Penahanan Insiden (`PB-02` & `PB-03`)** | `<= 10 menit` | **`8 menit`** (`08:10Z -> 08:18Z`, pencabutan kunci `COMPROMISED` + isolasi akun `SUSPENDED`) | `0` dokumen palsu lolos | **`0`** (*Fail-Closed* menolak RME/rujukan palsu & pasca-kompromi) | **TERCAPAI** |
| **Pemulihan Database PostgreSQL (`scripts/backup-restore-test.sh`)** | `<= 15 menit` | **`0 detik`** (< 1 menit pada uji restore nyata `jagamedis_20261217T142951Z.sql.gz`, 5/5 tabel identik) | `<= 24 jam` (harian) | **Sesuai jadwal harian** + checksum `SHA-256` terverifikasi | **TERCAPAI** |
| **Kontinuitas Input Klinis Offline (PWA + IndexedDB)** | `0 detik` (degradasi lokal) | **`0 detik`** (antrean outbox lokal tetap dapat menyimpan & menunda sinkronisasi aman) | `0` catatan lokal hilang | **`0`** (persisten di `resilio_offline_db` hingga *sync* terverifikasi HMAC) | **TERCAPAI** |
| **Integritas Bukti Forensik SIEM** | `<= 15 menit` | **`12 menit`** (`T+12m`, ekspor `GET /api/v1/audit-logs` + `integrityDigestSha256`) | `0` log hilang | **`0`** (UTC JSON 1-baris + redaksi rahasia aktif) | **TERCAPAI** |

---

## 3. Temuan Celah (*Gaps*) & Rencana Perbaikan Konkret

Latihan *tabletop* mengidentifikasi **3 celah nyata** yang perlu ditindaklanjuti:

| ID Gap | Deskripsi Celah yang Ditemukan Saat Tabletop | Dampak | Rencana Tindak Lanjut & Pemilik |
| :--- | :--- | :--- | :--- |
| **GAP-01** | Saat ini pemblokiran IP brute-force tingkat *network* (`ufw deny`) dan pencabutan paksa seluruh sesi `sessions` masih memerlukan perintah manual admin di host/DB (belum ada tombol *1-Click Revoke All Sessions* per pengguna di konsol `/admin`). | Menambah waktu *containment* sekitar 3–5 menit saat insiden aktif. | Tambahkan aksi `revokeUserSessions` pada panel Admin Regulator di rilis `v0.4` (`P-08b`). |
| **GAP-02** | Stempel waktu `signed_at` pada tanda tangan `Ed25519` masih mengandalkan jam server PostgreSQL/Node lokal (belum memakai *Trusted Timestamping Authority* RFC 3161 eksternal). | Jika penyerang menguasai host penuh dan memundurkan jam sistem, klasifikasi pra-kompromi bisa diperselisihkan secara hukum. | Integrasikan RFC 3161 TSA atau *hash-chained append-only log* pada rilis `v1.0` (`P-12`). |
| **GAP-03** | Pengiriman alert SIEM saat ini masih bersifat *pull* (membaca `/admin/siem-monitor` atau menjalankan `evaluate-logs.mjs`), belum terhubung ke webhook notifikasi *push* (email/Slack/Wazuh) 24/7. | Berisiko memperlambat *Mean Time to Detect (MTTD)* di luar jam kerja operasional. | Hubungkan `lib/audit/siem-emitter.ts` ke kolektor SIEM eksternal (Wazuh/Webhook) sesuai `docs/perencanaan/rencana-hardening-keamanan-dan-siem.md`. |
