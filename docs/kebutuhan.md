# Spesifikasi Kebutuhan & Kriteria Penerimaan — JagaMedis (`v1.0`)

> **Metadata Dokumen (PAW F1 — Ditetapkan Sebelum Fase Evaluasi)**
> - **Produk**: JagaMedis — Cryptographic Offline-First Hospital Information System (HIS) & Electronic Medical Record (RME)
> - **Pengembang / Pencipta**: Michael Alexander Newton (NIM: `105224017`)
> - **Versi Acuan Rilis**: `v1.0` (rilis terpadu PAW, Kriptografi, dan KKS)
> - **Tanggal Penguncian Kebutuhan**: 29 Desember 2026 *(di-commit sebelum pelaksanaan Fase 5 — Evaluasi Empat Dimensi)*
> - **Dokumen Rujukan Historis**: [docs/PAW/kebutuhan.md](./PAW/kebutuhan.md) (`v0.1`–`v0.3`), [docs/standar/matriks_standar_acuan_v0.3.md](./standar/matriks_standar_acuan_v0.3.md)

---

## 1. Latar Belakang & Ruang Lingkup Produk

JagaMedis dirancang untuk menyelesaikan empat permasalahan nyata pada sistem informasi rumah sakit dan rekam medis elektronik di Indonesia:

1. **Ketergantungan Server Tunggal (*Single Point of Failure / Downtime Chaos*)**: Ketika konektivitas internet faskes terputus atau layanan pusat mengalami gangguan, pelayanan klinis tetap harus berjalan tanpa kehilangan catatan medis melalui arsitektur *Offline-First PWA* (Service Worker + IndexedDB terenkripsi + *outbox sync*).
2. **Risiko Kebocoran Data Medis & Penyalahgunaan Hak Akses (OWASP A01 / BOLA-IDOR)**: Pembatasan akses wajib ditegakkan di sisi server berdasarkan autentikasi sesi persisten, RBAC 4 peran, kepemilikan objek, dan persetujuan eksplisit pasien (*Consent-Driven Access*, UU PDP No. 27/2022).
3. **Kerahasiaan & Non-Repudiation Rekam Medis (Permenkes No. 24/2022)**: Isi klinis SOAP dan lampiran citra biner wajib dilindungi dengan enkripsi AEAD (`AES-256-GCM` + `HKDF-SHA256` + `AAD` + `HMAC-SHA256`), riwayat bersifat *immutable* (koreksi hanya lewat *addendum*), serta keaslian penandatangan dokter diverifikasi melalui tanda tangan digital asimetris `Ed25519` (RFC 8032).
4. **Kesiapan Respons Insiden & Pemulihan (KKS)**: Infrastruktur harus mendukung isolasi darurat node faskes terinfeksi (*Ransomware Kill-Switch*), pencatatan log keamanan JSON UTC terpusat (SIEM), deteksi serangan otomatis, serta *backup/restore* teruji.

---

## 2. Matriks Pemisahan Wewenang 4 Peran (*Separation of Duties*)

| Peran (`UserRole`) | Wewenang Utama | Batasan Tegas (*Least Privilege*) |
| :--- | :--- | :--- |
| **`pasien`** | Cari faskes, booking & jadwal ulang, kelola profil & wali keluarga, lihat & dekripsi RME/citra milik sendiri, kelola izin akses (*1-Click Revoke*) & PIN 6-digit, lihat audit trail pribadi, buat tiket kendala. | Dilarang membaca RME/antrean/profil pasien lain (`403`/`404`) dan dilarang mengakses konsol staf/nakes/admin. |
| **`staf`** *(Admisi & Triase)* | Validasi kedatangan (*check-in*), daftar pasien *walk-in* via NIK, input triase & tanda vital awal (Hijau/Kuning/Merah), tetapkan DPJP dengan verifikasi PIN 6-digit, kelola administrasi rujukan masuk/keluar. | **Tidak dapat membaca isi SOAP/diagnosa sensitif RME masa lalu pasien** dan tidak dapat menandatangani RME/rujukan dokter. |
| **`nakes`** *(Dokter DPJP)* | Lihat jadwal & antrean pasien, cari pasien berizin, periksa SOAP + resep (dengan peringatan alergi) + unggah citra medis terenkripsi, buat addendum, terbitkan rujukan bertanda tangan `Ed25519`, kelola siklus kunci `Ed25519`, aktifkan *Break-Glass* IGD, bekerja *offline* + *sync outbox*. | Diblokir (`403` + log `IDOR_BLOCKED`) jika mencoba membuka pasien tanpa *Active Encounter* / *Access Grant* aktif (kecuali jalur *Break-Glass* beralasan klinis wajib). |
| **`admin`** *(Regulator)* | Verifikasi visual e-KYC pasien & lisensi e-KYD dokter (STR/SIP + registri kunci publik `Ed25519`), kelola master faskes & *Ransomware Kill-Switch* (`QUARANTINED`), pantau SIEM & tangani tiket kendala. | **Zero-Knowledge**: tidak memiliki kunci dekripsi untuk membaca konten klinis SOAP/citra medis pasien. |

---

## 3. Daftar Kebutuhan Bernomor & Kriteria Penerimaan Terukur (`K-01` s.d. `K-25`)

> **Konvensi Prioritas**: `Must` = wajib lulus 100% agar rilis `v1.0` sah; `Should` = penting untuk kelengkapan kualitas produk. Target ambang evaluasi fungsionalitas rilis `v1.0`: **minimal 80% total kebutuhan terpenuhi dan 100% kebutuhan `Must` lulus**.

### 3.1 Kebutuhan Fungsional — Portal Pasien (`K-01` s.d. `K-08`)

| ID | Pemetaan `UR` | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-01** | `UR-P01`, `UR-P09` | PAW, KKS | `Must` | Registrasi pasien berbasis NIK 16-digit & pengajuan e-KYC (KTP + selfie ber-watermark). | Form menolak NIK bukan 16 digit numerik atau kata sandi < 8 karakter; akun baru tersimpan berstatus `PENDING` tanpa langsung menimpa NIK terverifikasi sebelum disahkan admin. | Vitest (`validations.test.ts`, `phase2-end-to-end.test.ts`) + Uji UI |
| **K-02** | `UR-P02`, `UR-P03` | PAW | `Must` | Direktori & pencarian faskes pintar (gejala, kota, tipe, filter aktif) + profil dokter & cuaca lokasi (Open-Meteo). | `/pasien/faskes` menampilkan faskes dari PostgreSQL dengan filter teks/kota/tipe/"Hanya Faskes Aktif", memuat widget suhu Open-Meteo non-blocking (`<Suspense>`), dan `/pasien/faskes/[id]` menampilkan dokter beserta kuota atau halaman *not-found* dalam dashboard (sesi tetap aktif). | Vitest (`v035-kyd-register-ui.test.ts`, `cuaca.test.ts`) + Playwright (`his-core.spec.ts`) |
| **K-03** | `UR-P04` | PAW, KKS | `Must` | Pemesanan jadwal (*booking*), penjadwalan ulang tervalidasi Zod, & auto-consent sementara. | Booking membuat record `Appointment` & `AccessGrant` otomatis di PostgreSQL; booking ke faskes berstatus `QUARANTINED` ditolak server; jadwal ulang menolak tanggal lampau / jam ilegal via `RescheduleAppointmentSchema`. | Vitest (`phase2-end-to-end.test.ts`, `v035-rest-api-v1.test.ts`) |
| **K-04** | `UR-P05`, `UR-P06` | PAW, Kripto | `Must` | Riwayat rekam medis terenkripsi, dekripsi sisi klien, grafik tren tanda vital, & cetak resume A4. | Pasien dapat melihat daftar & detail RME miliknya, mendekripsi payload SOAP via Web Crypto AEAD, melihat grafik tensi sistolik/diastolik (`Recharts`), memverifikasi badge tanda tangan `Ed25519`, dan mencetak resume terisolasi (`#jagamedis-print-portal`). | Vitest (`phase4-ui-a11y-devops.test.ts`, `crypto.test.ts`) + Uji UI |
| **K-05** | `UR-P12` | PAW, Kripto | `Should` | Akses & dekripsi lampiran citra medis biner (Rontgen, USG, Lab, EKG). | Endpoint `/api/v1/attachments/[id]` mengembalikan ciphertext biner hanya kepada pemilik sah / dokter berizin (`200`) dan menolak pasien lain (`403`); dekripsi biner lolos verifikasi `HMAC-SHA256` sebelum ditampilkan. | Vitest (`phase3-architecture-pwa.test.ts`, `api-v1-phase-b.test.ts`) |
| **K-06** | `UR-P07`, `UR-P10` | KKS, PAW | `Must` | Kedaulatan izin akses (*1-Click Revoke* UU PDP) & PIN persetujuan 6-digit DPJP. | Pasien dapat memberi dan mencabut (`isRevoked=true`) `AccessGrant` secara instan melalui konfirmasi `ConfirmModal` (nol `window.confirm`); akses dokter yang dicabut langsung ditolak di server; PIN 6-digit wajib valid pada penugasan DPJP. | Vitest (`access-control.test.ts`, `phase1-security-crypto.test.ts`) + Playwright (`his-core.spec.ts`) |
| **K-07** | `UR-P07` | KKS | `Must` | Audit trail pribadi transparan bagi pasien. | `/pasien/audit-log` & `GET /api/v1/audit-logs` menampilkan log akses ke data pasien sendiri (termasuk peringatan `BREAK_GLASS` / `IDOR_BLOCKED`) tanpa membocorkan log pasien lain. | Vitest (`api-v1-phase-b.test.ts`, `access-control.test.ts`) |
| **K-08** | `UR-P08`, `UR-P11` | PAW | `Should` | Manajemen profil mandiri, wali keluarga (*Family Proxy*), & pelaporan tiket kendala. | Pasien dapat memperbarui kontak darurat & alergi (`PATCH /api/v1/patients/me`), melakukan CRUD tanggungan keluarga (`/api/v1/patients/me/family-members`), dan mengirim tiket kendala non-medis (`/pasien/tiket-kendala`). | Vitest (`api-v1-phase-b.test.ts`, `v035-rest-api-v1.test.ts`) |

### 3.2 Kebutuhan Fungsional — Staf Admisi & Triase (`K-09` s.d. `K-11`)

| ID | Pemetaan `UR` | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-09** | `UR-S01` | PAW | `Must` | Check-in antrean booking & pendaftaran pasien *walk-in* di loket admisi. | Staf mengubah status antrean `PENDING_ARRIVAL -> WAITING_TRIAGE` dan mendaftarkan pasien *walk-in* ber-NIK valid (`WalkInAdmisiSchema`) langsung ke PostgreSQL. | Vitest (`phase2-end-to-end.test.ts`, `v035-rest-api-v1.test.ts`) |
| **K-10** | `UR-S02` | PAW | `Must` | Pengkajian triase keperawatan & tanda vital fisiologis (*Clinical Decision Support*). | Input triase memvalidasi rentang fisiologis tanda vital via Zod, menyimpan `TriageAssessment` atomik dengan kategori `MERAH`/`KUNING`/`HIJAU`, dan memajukan status antrean ke `WAITING_DOCTOR`. | Vitest (`phase2-end-to-end.test.ts`, `validations.test.ts`) |
| **K-11** | `UR-S03`, `UR-S04` | KKS, PAW | `Must` | Penugasan DPJP ber-PIN 6-digit & administrasi rujukan masuk/keluar lintas faskes. | `AssignDpjpSchema` menolak PIN kosong/bukan 6 digit; penetapan valid menerbitkan `ActiveEncounter` dan izin dokter; staf tidak dapat membaca RME pasien (`403`) dan dapat memproses status rujukan di `/staf/rujukan`. | Vitest (`phase1-security-crypto.test.ts`, `phase2-end-to-end.test.ts`, `api-v1-phase-b.test.ts`) |

### 3.3 Kebutuhan Fungsional — Dokter Pemeriksa / DPJP (`K-12` s.d. `K-16`)

| ID | Pemetaan `UR` | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-12** | `UR-T01`, `UR-T02` | KKS, PAW | `Must` | Registrasi e-KYD (STR/SIP) berstatus `PENDING` + dasbor antrean & kalender praktik mingguan. | Pendaftaran dokter menyimpan `User(PENDING)`, `Doctor(isActive=false)`, & `KydSubmission` secara atomik di PostgreSQL tanpa `localStorage`; dokter aktif melihat antrean hari ini (`/nakes`) dan kalender mingguan (`/nakes/jadwal`) sinkron WIB. | Vitest (`v035-kyd-register-ui.test.ts`, `phase3-architecture-pwa.test.ts`) |
| **K-13** | `UR-T03`, `UR-T08` | KKS | `Must` | Pencarian pasien ber-izin, pertahanan BOLA/IDOR, & protokol darurat IGD (*Break-Glass*). | Dokter tanpa izin ditolak `403` saat membaca RME pasien lain dan menghasilkan log `IDOR_BLOCKED`; pemicuan `POST /api/v1/break-glass` dengan alasan klinis wajib memberi akses darurat sementara sekaligus memicu alarm SIEM `CRITICAL`. | Vitest (`access-control.test.ts`, `api-v1-phase-b.test.ts`) |
| **K-14** | `UR-T04`, `UR-T09`, `UR-T10` | PAW, Kripto | `Must` | Pemeriksaan SOAP tervalidasi Zod, deteksi kontraindikasi alergi, enkripsi AEAD, & *addendum immutable*. | Form SOAP tervalidasi `PemeriksaanKlinisSchema`, memberi peringatan alergi obat, mengenkripsi payload sebelum simpan ke PostgreSQL, menolak `PUT`/`DELETE /api/v1/medical-records/[id]` dengan `405 Method Not Allowed`, dan mendukung koreksi *addendum* (`version + 1`). | Vitest (`clinical.test.ts`, `phase2-end-to-end.test.ts`, `v035-rest-api-v1.test.ts`) |
| **K-15** | `UR-T05`, `UR-T06`, `UR-T07` | PAW, Kripto | `Must` | Operasional *Offline-First* PWA (Service Worker + IndexedDB) & *outbox sync* terverifikasi HMAC. | `public/sw.js` & `public/manifest.json` valid; `POST /api/v1/sync/outbox` menolak permintaan tanpa sesi (`401`), menolak payload dengan HMAC dimodifikasi (`422` RFC 9457), menolak faskes karantina, dan menyimpan berkas offline sah (`201`). | Vitest (`phase3-architecture-pwa.test.ts`, `api-v1-phase-b.test.ts`) |
| **K-16** | `UR-T06` | Kripto, PAW | `Must` | Penerbitan surat rujukan digital lintas faskes & manajemen siklus hidup kunci `Ed25519`. | Dokter dapat menerbitkan rujukan persisten PostgreSQL (`/nakes/rujukan`) bertanda tangan `Ed25519` (faskes karantina otomatis dikecualikan) serta melakukan pembangkitan, rotasi (`ROTATED`), pencabutan (`REVOKED`), dan pelaporan kompromi (`COMPROMISED`) di `/nakes/kunci-digital`. | Vitest (`public-key-crypto.test.ts`, `api-v1-phase-b.test.ts`) |

### 3.4 Kebutuhan Fungsional — Admin Regulator (`K-17` s.d. `K-19`)

| ID | Pemetaan `UR` | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-17** | `UR-A01`, `UR-A02`, `UR-A06` | KKS, Kripto | `Must` | Verifikasi e-KYC pasien, verifikasi STR/SIP e-KYD dokter, & registri kunci publik `Ed25519`. | Admin dapat menyetujui/menolak e-KYC & e-KYD secara persisten di PostgreSQL (`/admin/verifikasi-kyc`, `/admin/verifikasi-kyd`) dan meninjau fingerprint SHA-256 kunci publik `Ed25519` seluruh dokter terdaftar. | Vitest (`phase2-end-to-end.test.ts`, `api-v1-phase-b.test.ts`) + Playwright (`his-core.spec.ts`) |
| **K-18** | `UR-A03` | KKS | `Must` | Master fasilitas kesehatan & *Ransomware Kill-Switch* (`ACTIVE` <-> `QUARANTINED`). | Admin dapat menambah faskes & mengaktifkan karantina via `ConfirmModal` (`PATCH /api/v1/faskes/[id]/quarantine`); saat `QUARANTINED`, booking pasien & penulisan RME dokter untuk faskes tersebut langsung diblokir server. | Vitest (`phase2-end-to-end.test.ts`, `faskes-id.test.ts`) + Playwright (`his-core.spec.ts`) |
| **K-19** | `UR-A04`, `UR-A05`, `UR-A07` | KKS | `Must` | SIEM Security Monitor, deteksi 4 skenario serangan, & penanganan tiket kendala (*Zero-Knowledge*). | `/admin/siem-monitor` & `GET /api/v1/audit-logs` menampilkan log terpusat UTC + `integrityDigestSha256`; mesin deteksi `security/detection/evaluate-logs.mjs` mendeteksi >= 3 skenario serangan (`TP=4, FP=0, Precision=100%`); admin tidak dapat membaca plaintext medis pasien. | Vitest (`api-v1-phase-b.test.ts`) + `evaluate-logs.mjs --self-test` + Playwright (`his-core.spec.ts`) |

### 3.5 Kebutuhan Kriptografi Inti (`K-20` s.d. `K-22`)

| ID | Acuan Standar | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-20** | NIST SP 800-38D, RFC 5869, RFC 2104 | Kripto | `Must` | Enkripsi AEAD `AES-256-GCM` + IV 96-bit CSPRNG + AAD + pemisahan kunci `HKDF-SHA256` + `HMAC-SHA256` *constant-time*. | 100% deteksi bit-flip pada 16-byte GCM tag, ciphertext, dan 12-byte IV (`CRIT-01`); 100/100 IV unik (`CRIT-03`); 0 kolisi pada 40 sub-kunci HKDF lintas 20 pasien (`CRIT-04`); verifikasi HMAC memakai `crypto.subtle.verify("HMAC", ...)` tanpa fallback `legacy-aes`; validasi hex ketat Fail-Closed. | `npm run test:kripto` (`crypto.test.ts` + `crypto-evaluation.test.ts`) |
| **K-21** | RFC 8032, FIPS 186-5, NIST SP 800-57 | Kripto | `Must` | Tanda tangan digital `Ed25519` pada RME & Rujukan + *Key Wrapping* KEK (`HKDF + AES-256-GCM + AAD`). | 100% deteksi bit-flip di seluruh 64 byte tanda tangan `Ed25519` dan mutasi field kanonikal (`CRIT-02`); menolak *cross-protocol replay* RME vs Rujukan (`A3-6`); kunci privat terbungkus gagal dibuka jika KEK/AAD dokter/keyId diubah (`B4-1`, `CRIT-05`); kebijakan `ROTATED`/`REVOKED`/`COMPROMISED` ditegakkan (`B4-2..B4-5`). | `npm run test:kripto` (`public-key-crypto.test.ts` + `crypto-evaluation.test.ts`) |
| **K-22** | Kriptografi F3 & F4 | Kripto | `Must` | Reproduktibilitas uji kriptografi 1-perintah offline & higiene kode statis. | `npm run test:kripto` berjalan 100% offline tanpa PostgreSQL dan lulus 100% (**28/28 tes**); audit statis (`CRIT-06`) menjamin nol `Math.random()`, nol `===` pada HMAC, nol algoritma lemah (`md5`/`sha1`/`AES-ECB`), dan nol kunci privat di repositori. | `npm run test:kripto` + `gitleaks` |

### 3.6 Kebutuhan Keamanan, Integrasi API, & Non-Fungsional (`K-23` s.d. `K-25`)

| ID | Acuan Standar | Domain | Prioritas | Deskripsi Kebutuhan | Kriteria Penerimaan Terukur (*Acceptance Criteria*) | Metode Verifikasi |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **K-23** | OWASP Top 10:2025, ASVS, CIS Docker | KKS, PAW | `Must` | Autentikasi Better Auth 4-jam, rate limiting `429`, 6 header keamanan + HSTS + TLS 1.2/1.3, hardening container & backup/restore. | Login salah berulang memicu `429` + `Retry-After` dengan pesan seragam anti-enumeration (`401`); 6 header keamanan terpasang & `x-powered-by` bersih; `gateway` TLS 1.2/1.3 + HSTS, `app`/`db` non-root tanpa `ports:`; `gitleaks` `0` kebocoran; uji restore DB berhasil dengan RTO tercatat. | Vitest (`v034-auth-hardening-ux.test.ts`), `cek-header.mjs`, `verify-hardening.sh`, `backup-restore-test.sh`, `gitleaks` |
| **K-24** | RFC 9457, OpenAPI 3.1.0 | PAW | `Must` | Kontrak REST API v1 modular (36 rute, 60 metode HTTP) + validasi OpenAPI 3.1 + integrasi eksternal Open-Meteo. | Seluruh error API menggunakan `application/problem+json` (RFC 9457); `GET /api/v1/openapi.json` valid `3.1.0` & `docs/api/openapi.yaml` lulus `@redocly/cli lint` (`0` error); endpoint `/api/v1/cuaca` menerapkan timeout + fallback aman. | `@redocly/cli lint`, Vitest (`faskes*.test.ts`, `api-v1-phase-b.test.ts`, `cuaca.test.ts`), `smoke-test.mjs` |
| **K-25** | WCAG 2.1 AA, Core Web Vitals, ISO/IEC 25010 | PAW | `Should` | Aksesibilitas UI, performa lab Lighthouse, usability SUS Indonesia, CI/CD, & deployment HTTPS publik. | Nol `<label>` yatim & nol `window.alert`/`confirm` di kode UI; 100% modul `features/` `<= 350` LOC & `0` berkas kode `> 500` LOC; CI GitHub Actions hijau pada commit `v1.0`; deployment HTTPS publik lulus `smoke-test.mjs`; pengukuran nyata **SUS Indonesia (5 responden)** dan **Lighthouse Lab** (`LCP`, `TBT/INP`, `CLS`, `Accessibility`) terdokumentasi di `docs/evaluasi/`. | Vitest (`phase4-ui-a11y-devops.test.ts`), GitHub Actions CI, `smoke-test.mjs`, Lighthouse Chrome, Kuesioner SUS |

---

## 4. Aturan Evaluasi & Keterlacakan

1. Seluruh 25 kebutuhan (`K-01` s.d. `K-25`) dipetakan satu-ke-satu ke fitur, mekanisme kriptografi, kontrol keamanan, dan bukti uji pada [docs/keterlacakan.md](./keterlacakan.md).
2. Hasil evaluasi fungsionalitas aktual pada URL rilis `v1.0` akan dicatat secara jujur di `docs/evaluasi/fungsionalitas.md` setelah deployment (Fase 3) tanpa mengubah kriteria penerimaan yang telah dikunci pada dokumen ini.
