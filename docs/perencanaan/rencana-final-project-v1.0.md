# Dokumen Perencanaan Induk Final Project Terpadu (`v1.0`) — JagaMedis

> **Metadata Perencanaan**
> - **Produk**: JagaMedis — Cryptographic Offline-First Hospital Information System (HIS) & Electronic Medical Record (RME)
> - **Pengembang / Pencipta**: **Michael Alexander Newton** (NIM: **`105224017`**)
> - **Repositori**: `https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber`
> - **Branch Kerja**: `final-project/v1.0` (berbasis `chore/unify-test-db` `34edf08` yang sudah memuat `main` `2921f22` + penyatuan basis data uji `produk_test`)
> - **Target Rilis Tunggal**: Tag Git **`v1.0`** dan **GitHub Release `v1.0`** (satu rilis bersama untuk ketiga mata kuliah)
> - **Status Dokumen**: **AKTIF — Fase 0, 1, 2, & 4 SELESAI (`2 Jan 2027`); Fase 3 siap deploy Vercel; lanjut Fase 5 (Evaluasi & DJKI) + Fase 6 (Laporan PDF KKS/Kripto/PAW & Tag `v1.0`)**
> - **Tanggal Disusun / Diperbarui**: 28–29 Desember 2026
> - **Prinsip Anti-Halusinasi**: Seluruh hasil pengujian, skor SUS, metrik Lighthouse, keluaran asesmen kerentanan, URL deployment HTTPS, dan bukti pengajuan DJKI **wajib berasal dari pengukuran dan tindakan nyata pengguna** pada rilis `v1.0`. Tidak ada angka atau tangkapan layar rekaan.

---

## 1. Jadwal Kritis & Tenggat Ketiga Mata Kuliah

Karena **KKS, Kriptografi, dan PAW wajib memakai satu commit & tag rilis yang sama (`v1.0`)**, seluruh kesiapan kode, CI/CD, deployment HTTPS, uji ulang, dan bukti pengajuan DJKI harus tuntas mengikuti tenggat paling awal (**KKS — 3 Januari 2027**).

| Urutan | Mata Kuliah (Kode) | Bobot & Skala | Tenggat Resmi | Target Selesai Internal | Luaran Unggah Wajib |
| :---: | :--- | :---: | :--- | :---: | :--- |
| **1** | **Keamanan Komputasi dan Siber (`052353`)** | 35% (`70` poin) | **Minggu, 3 Januari 2027, 23.59 WIB** | **2 Jan 2027** | Laporan Final Project PDF (7 Bab + Lampiran), Presentasi (PDF/PPTX), Bukti Pengajuan DJKI, Teks Daring (`Repository`, `v1.0`, `Commit`, `Akun uji`) |
| **2** | **Kriptografi (`052357`)** | 35% (`100` poin) | **Rabu, 6 Januari 2027, 23.59 WIB** *(Demo Pekan 16: ±3m + ±2m TJ)* | **5 Jan 2027** | `105224017_MichaelAlexanderNewton_FinalProjectKriptografi.pdf` (8 Bagian), Bukti Pengajuan DJKI (PDF), Teks Daring (`Repository`, `v1.0`, ringkasan hasil uji, ID uji kritis) |
| **3** | **Pengembangan Aplikasi Web (`052355`)** | 35% (`70` poin) | **Sabtu, 9 Januari 2027, 04.59 WIB** *(batas terketat pada Panduan PDF; Moodle tertulis 23.59 WIB)* | **7 Jan 2027** | Laporan Final Project PDF, Bukti Pengajuan DJKI, Teks Daring (URL HTTPS produk, Repo, GitHub Release `v1.0`, tag `v1.0`) |

---

## 2. Keputusan Final Pengguna (Terkunci — Acuan Eksekusi)

Seluruh keputusan strategis telah ditetapkan pengguna pada **28 Desember 2026** dan menjadi acuan baku saat eksekusi dimulai:

| Kode | Topik Keputusan | Pilihan Terkunci | Spesifikasi Eksekusi yang Wajib Dijalankan |
| :---: | :--- | :--- | :--- |
| **KEP-01** | **Platform Deployment HTTPS Publik Gratis** | **`D1` — Vercel Free + Neon PostgreSQL Free** | Siapkan konfigurasi build & deployment untuk Vercel (`npx prisma generate && npx prisma migrate deploy && npm run build`), dukung `BETTER_AUTH_URL` HTTPS publik (`*.vercel.app`) pada `trustedOrigins` di `lib/auth.ts`, siapkan `docs/evaluasi/deployment-v1.0.md`, dan pertahankan stack Docker Compose + VM lokal untuk bukti KKS (`sec-0.2`/`sec-0.3`/`v1.0`). |
| **KEP-02** | **Cakupan Pembersihan File Tidak Terkait Proyek** | **`C1` — Pembersihan Aman** | Hapus **hanya** berkas draf/sampah tak dirujuk (`notes/`, `docs/Latihan1.md`, `SPECIFICATION.md`, `docs/image.png`, `docs/PAW/image.png`, `docs/api/redoc.html`, & `.DS_Store`). **Pertahankan** `docker/Dockerfile.before`, `docs/api/index.html` (regenerasi dari `openapi.yaml` `v1.0`), seluruh `security/` Tugas 1–3, & seluruh 203 pengujian (`test:run` + `test:legacy`). |
| **KEP-03** | **Penguatan Teknis `v1.0`** | **`H1` — Terarah & Cepat** | (1) Buat `.github/workflows/ci.yml` (`lint`, `tsc`, `test:kripto`, `test:unit`, `test:integrasi` Postgres, Redocly OpenAPI lint, `next build`, Gitleaks, `npm audit --omit=dev`); (2) ubah `Dockerfile` ke `npm ci --no-audit --no-fund` + tambah resource & log rotation limits di `docker-compose.yml`; (3) buat `tests/crypto-evaluation.test.ts` (*bit-flip sweep* + pemeriksaan statis kriptografi) & skrip `npm run test:kripto`; (4) tambah spec Playwright alur inti HIS (`e2e/his-core.spec.ts`); (5) terapkan perbaikan nyata dari temuan pentest/Lighthouse pengguna. |
| **KEP-04** | **Responden Uji Usability SUS Indonesia** | **5 Responden Nyata** | Siapkan instrumen, skenario tugas seragam, & templat tabel perhitungan SUS Bahasa Indonesia (Sharfina & Santoso, 2016) + interpretasi Bangor et al. (2009) untuk **5 responden nyata** di `docs/evaluasi/usability-sus.md` (menunggu input jawaban riil dari 5 responden pengguna; nol data fiktif). |
| **KEP-05** | **Identitas Pencipta & Pengajuan DJKI e-Hak Cipta** | **Michael Alexander Newton (`105224017`)** | Gunakan identitas **Michael Alexander Newton** (NIM **`105224017`**) pada `docs/ciptaan/` (deskripsi ciptaan, manual penggunaan, kontribusi orisinal vs pihak ketiga vs AI, draf surat pernyataan), `ATTRIBUTION.md`, `LICENSE`, dan penamaan berkas laporan **`105224017_MichaelAlexanderNewton_FinalProjectKriptografi.pdf`**. Pengajuan aktual di `e-hakcipta.dgip.go.id` dilakukan pengguna dan tanda terima (PII disamarkan) disimpan di `docs/ciptaan/`. |
| **KEP-06** | **Perombakan Struktur Folder & Modularisasi SOLID** | **`R1.5 + Opsi 1` — 100% Domain-Driven Functional Separation (5 Batch) [SELESAI]** | Rombak tuntas 100% lapisan `lib/` & `components/` (`mockData.ts` -> `lib/types/*` + `prisma/fixtures/seed-*.ts`, `openapi-spec.ts` -> `lib/api/openapi/*`, `lib/crypto/{signature,aes}.ts` -> modul spesifik, sisa `lib/actions/*` -> `features/` + fasad tipis, 3 komponen besar) serta pisahkan secara fungsional **seluruh 25 halaman & komponen aktif `app/(auth)/` & `app/(dashboard)/`** (9 God Pages `> 500 LOC` + 16 halaman aktif lainnya) ke modul domain kohesif di `features/` (**`0` file kode `> 500 LOC`**, **`100%` `features/` `<= 350 LOC`**, **`0` impor `@/lib/db/mockData`** di kode produksi). Terdokumentasi lengkap di `docs/perubahan/refactor-solid-v1.0.md`. |
| **KEP-07** | **Pemisahan Profil Lingkungan Development vs Deployment Bersih** | **`Opsi P1` — Admin Bootstrap + Master Faskes + Flag Opsional UAT (`SELESAI DI KODE`)** | Tetap menggunakan **1 repositori & 1 tag `v1.0`** yang sama dengan profil terpisah: **(a) Development/Lokal** memakai `prisma/seed.ts` (4 akun demo & fixture lengkap); **(b) Deployment Produksi (Vercel + Neon)** wajib `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` (tombol demo mati di UI & diblokir server dengan log SIEM `WARN`), memakai `prisma/seed-prod.ts` (`npm run db:seed:prod`) berbasis env (`ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` >= 12 karakter, + flag opsional `SEED_UAT_ACCOUNTS=true` & `UAT_TEST_PASSWORD` untuk 3 akun uji sintetis tanpa data pribadi nyata). |

---

## 3. Audit Gap Menyeluruh terhadap Rubrik 3 Mata Kuliah (`v0.3.8` -> `v1.0`)

### 3.1 Keamanan Komputasi dan Siber (KKS — 70 Poin, Tenggat 3 Jan 2027)

| Kriteria Rubrik (Sub-CPMK, Poin) | Kondisi Saat Ini (`v0.3.8`) | Gap Menuju Skor 100% (`v1.0`) | Target Berkas / Bukti |
| :--- | :--- | :--- | :--- |
| **1. Analisis skenario serangan** *(S2, 10 poin)* | Pemetaan MITRE parsial di `alerts-analysis.md` (1 kolom singkat per rule). | **Belum ada dokumen analisis skenario serangan menyeluruh** minimal 2 skenario lengkap (rantai serangan *kill-chain* -> Tactic & Technique ID MITRE ATT&CK -> kontrol pencegahan & deteksi aktual JagaMedis -> titik pemutusan rantai). | `security/attack-scenarios.md` (3 skenario: Credential Brute-Force + BOLA/IDOR, Kompromi Workstation Dokter + Pemalsuan Rujukan, Ransomware Node Faskes + Outbox Tampering) |
| **2. Kontrol jaringan & data pada rilis akhir** *(S4, 10 poin)* | Lengkap untuk `sec-0.3` (`18 Des 2026`), namun `package.json` baru naik ke `next@16.5.3` & `better-auth@1.7.31` pada `28 Des 2026`. | **Wajib uji ulang pada rilis `v1.0`**: rebuild image `jagamedis:v1.0`, jalankan ulang `collect-kks-tugas3-evidence.sh` (`tls-check.txt`, `scan-after.txt`, `gitleaks.json`), scan Trivy `v1.0`, dan `backup-restore-test.sh` terbaru dengan timestamp `v1.0`, serta rapikan catatan lama di `security/firewall-rules.md`. | `security/{tls-check,scan-after,secrets-scan}.txt`, `security/gitleaks.json`, `security/image-scan-v1.0.txt`, `security/backup-restore.md`, `security/firewall-rules.md` |
| **3. Deteksi & respons pada rilis akhir** *(S5, 10 poin)* | 4 aturan SIEM (`TP=4, FP=0`), `simulate-attacks.sh`, & 3 playbook `PB-01..03` sudah ada. | Uji ulang seluruh 3+ skenario pada rilis `v1.0` + siapkan naskah & uji gladi demonstrasi langsung **1 peringatan dipicu nyata & ditangani sesuai playbook** (beserta bukti log eksekusi). | `security/alerts-analysis.md`, `security/detection/*`, `security/playbooks/PB-01..03.md` |
| **4. Asesmen kerentanan & uji penetrasi terbatas** *(S6, 12 poin)* | Belum ada formulir izin tertulis dan belum ada laporan asesmen ber-CVSS v4.0. | **Wajib dibuat**: (a) formulir izin & lingkup pengujian tertulis pada lingkungan uji sendiri (`security/pentest-scope-authorization.md`), (b) pelaksanaan asesmen nyata (audit konfigurasi, OWASP ZAP baseline / curl / header / BOLA / IDOR / rate limit / Trivy / Gitleaks) dengan bukti nyata & skor **CVSS v4.0** + konteks risiko JagaMedis. | `security/pentest-scope-authorization.md`, `security/vulnerability-assessment.md`, bukti log di `security/pentest/` |
| **5. Perbaikan, uji ulang & efektivitas kontrol** *(S6, 12 poin)* | Belum ada laporan retest pasca-asesmen `v1.0` dan matriks tunggal `Risiko -> Kontrol -> Bukti`. | Tutup temuan High/Critical yang ditemukan (atau dokumentasikan *risk acceptance* berjustifikasi kuat), jalankan uji ulang dengan bukti nyata, dan bangun matriks lengkap `Risiko -> Kontrol -> Bukti` yang tertaut ke `docs/keterlacakan.md`. | `security/retest-and-control-effectiveness.md`, `docs/keterlacakan.md` |
| **6. Kebijakan keamanan & rencana perbaikan** *(S6, 8 poin)* | Kebijakan tersebar di beberapa file (`secrets.md`, `bcp.md`, `firewall-rules.md`); belum ada dokumen kebijakan keamanan terpadu yang dapat diperiksa + rencana perbaikan berprioritas dengan PIC & tenggat. | Buat dokumen kebijakan keamanan terpadu yang setiap pasalnya terhubung ke bukti repo, disertai tabel rencana perbaikan berprioritas (**Prioritas, Aksi, Penanggung Jawab, Tenggat, Residual Risk**). | `security/security-policy.md` |
| **7. Integrasi produk & penguasaan demonstrasi** *(S6, 8 poin)* | Integrasi Web+Kripto+KKS sudah berjalan di kode, tetapi belum ada bukti uji end-to-end terbaru pada `v1.0`, laporan PDF 7 Bab, & dek presentasi. | Jalankan uji E2E terintegrasi pada `v1.0`, mutakhirkan `docs/keterlacakan.md`, susun **Laporan Final Project KKS (7 Bab + Lampiran -> PDF)** & **Slide Presentasi**, serta lampirkan bukti DJKI. | `docs/KKS/FinalProject/Laporan_FinalProject_KKS.md` (-> PDF), `docs/KKS/FinalProject/Slide_Outline_KKS.md`, `docs/ciptaan/` |

---

### 3.2 Pengembangan Aplikasi Web (PAW — 70 Poin, Tenggat 9 Jan 2027, 04.59 WIB)

| Kriteria Rubrik R4 (Poin) | Kondisi Saat Ini (`v0.3.8`) | Gap Menuju Skor 100% (`v1.0`) | Target Berkas / Bukti |
| :--- | :--- | :--- | :--- |
| **F1. Analisis kebutuhan & kriteria penerimaan** *(10 poin)* | Ada di `docs/PAW/kebutuhan.md`, **belum ada di path wajib `docs/kebutuhan.md`** dan kriteria penerimaan terukur perlu difinalisasi & **di-commit SEBELUM evaluasi dijalankan**. | Buat `docs/kebutuhan.md` (ID bernomor `K-01..K-25` / peta `UR-*`, prioritas, kriteria penerimaan terukur yang dapat diuji) dan **commit duluan** sebelum fase evaluasi dimulai agar riwayat Git membuktikan urutan kronologis! | `docs/kebutuhan.md` *(wajib commit sebelum Fase Evaluasi)* |
| **F2. API pada rilis** *(10 poin)* | 36 route `/api/v1/*`, `docs/api/openapi.yaml` valid (`0` error Redocly), Vitest lulus lokal; **CI GitHub Actions belum ada**. | Buat `.github/workflows/ci.yml` yang menjalankan lint, tsc, Vitest + service Postgres, & build, lalu pastikan **run CI lulus (hijau) pada commit tag `v1.0`** + sinkronkan `docs/api/openapi.yaml` ke versi `1.0.0`. | `.github/workflows/ci.yml`, `docs/api/openapi.yaml`, `lib/api/openapi-spec.ts` |
| **F3. Integrasi antarkomponen & keterlacakan** *(10 poin)* | `docs/keterlacakan.md` masih `v0.3.4`; `docs/arsitektur.md` masih di `docs/PAW/arsitektur.md` (belum ada di `docs/arsitektur.md`). | Buat/sinkronkan `docs/arsitektur.md` (termasuk kontrak antarmuka Web <-> Kriptografi <-> KKS) dan perbarui penuh `docs/keterlacakan.md` sesuai templat resmi PAW (`ID | Kebutuhan | Fitur | Mekanisme Kriptografi | Kontrol Keamanan | Skenario Uji | Hasil pada rilis v1.0 + tautan bukti`). | `docs/arsitektur.md`, `docs/keterlacakan.md` |
| **F4. Verifikasi keamanan pada rilis** *(10 poin)* | `docs/keamanan.md` lengkap untuk `v0.3`. | Evaluasi ulang risiko pasca-integrasi `v1.0`, jalankan ulang seluruh uji negatif & Gitleaks pada commit `v1.0`, dan perbarui `docs/keamanan.md` ke versi `v1.0`. | `docs/keamanan.md`, `security/gitleaks.json` |
| **F5. Integrasi, deployment, & CI/CD** *(8 poin)* | Baru jalan di lokal/Docker loopback `127.0.0.1:8443`; belum ada URL HTTPS publik & belum ada workflow CI. | Deploy rilis `v1.0` ke URL HTTPS publik yang dapat diakses dari jaringan lain (berdasarkan **KEP-01**), pastikan migrasi DB sukses di lingkungan deploy, CI lulus penuh, & dokumentasikan langkah deployment. | `.github/workflows/ci.yml`, `docs/evaluasi/deployment-v1.0.md`, `README.md`, `.env.example` |
| **F6. Evaluasi empat dimensi** *(10 poin)* | Indeks `docs/evaluasi/README.md` sudah dibuat di Fase 0; isi 4 dimensi pengukuran belum dijalankan. | Lengkapi `docs/evaluasi/` dengan 4 dimensi pengukuran **nyata** pada URL rilis `v1.0`: (1) Fungsionalitas (% pemenuhan >= 80%), (2) Usability (**SUS Bahasa Indonesia** Sharfina & Santoso 2016 + Bangor 2009), (3) Performa (**Lighthouse lab** LCP/INP/CLS + kondisi pengujian), (4) Keamanan ulang. | `docs/evaluasi/{README,fungsionalitas,usability-sus,performa-lighthouse,keamanan,perbaikan}.md` |
| **F7. Perbaikan & pemenuhan kebutuhan** *(7 poin)* | Belum ada siklus temuan evaluasi `v1.0` -> perbaikan -> uji ulang. | Catat temuan nyata dari 4 dimensi evaluasi, terapkan perbaikan terprioritas pada kode, jalankan uji regresi, dan buktikan >= 80% kebutuhan fungsional `docs/kebutuhan.md` terpenuhi. | `docs/evaluasi/perbaikan.md`, `CHANGELOG.md` |
| **F8. Kelengkapan rilis** *(5 poin)* | `LICENSE` ada; `docs/ciptaan/README.md` sudah ada di Fase 0; `ATTRIBUTION.md` masih lama di `docs/ATTRIBUTION.md` (belum di root); bukti DJKI belum ada; `package.json` masih `0.3.5`. | Buat `ATTRIBUTION.md` lengkap di root (seluruh pustaka & lisensi aktual), naikkan versi ke `1.0.0`, finalisasi `README.md` (termasuk URL HTTPS & tautan Release `v1.0`), perbarui `AI_LOG.md`, simpan bukti pengajuan DJKI di `docs/ciptaan/`, buat **GitHub Release `v1.0`**, dan susun Laporan PDF PAW. | `ATTRIBUTION.md`, `LICENSE`, `README.md`, `AI_LOG.md`, `docs/ciptaan/`, `docs/PAW/FinalProject/Laporan_FinalProject_PAW.md` (-> PDF) |

---

### 3.3 Kriptografi (100 Poin, Tenggat 6 Jan 2027, 23.59 WIB)

| Kriteria Rubrik R4 (Poin) | Kondisi Saat Ini (`v0.3.8`) | Gap Menuju Skor 100% (`v1.0`) | Target Berkas / Bukti |
| :--- | :--- | :--- | :--- |
| **F1. Ketepatan & penerapan mekanisme pada rilis akhir** *(15 poin)* | `HKDF-SHA256`, `AES-256-GCM` + 96-bit IV + AAD, Web Crypto `HMAC-SHA256`, `Ed25519` + Key Wrapping KEK sudah berjalan penuh dan teruji. | Pastikan seluruh parameter & acuan standar (NIST SP 800-38D, SP 800-57, FIPS 186-5, RFC 5869, RFC 2104, RFC 8032) konsisten di semua jalur data (`SOAP`, `Addendum`, `Citra Biner`, `Outbox`, `Rujukan`, `Key Wrapping`) dan didokumentasikan pada `v1.0`. | `docs/cryptography/CRYPTO_SPEC.md`, `lib/crypto/*` |
| **F2. Integrasi & keterlacakan pada produk bersama** *(15 poin)* | `docs/keterlacakan.md` belum mutakhir ke `v1.0` dan belum memuat analisis titik lemah integrasi. | Mutakhirkan `docs/keterlacakan.md` untuk rilis `v1.0` + tambahkan subbagian **Analisis Titik Lemah Integrasi Kriptografi** (memori browser `encryptionKeyHex`, batas KEK server `SIGNING_KEY_WRAP_SECRET`, stempel waktu `signed_at`, isolasi `server-only`, redaksi SIEM) beserta penanganannya. | `docs/keterlacakan.md`, `docs/cryptography/CRYPTO_SPEC.md` |
| **F3. Rancangan & pelaksanaan evaluasi** *(15 poin)* | Ada 22 uji kriptografi (`crypto.test.ts` 11 + `public-key-crypto.test.ts` 11), tetapi **Uji Kritis** & **teknik evaluasi tambahan** belum ditetapkan secara formal di `EVALUASI.md`. | Tetapkan daftar eksplisit **Uji Kritis (`CRIT-01..06`)** beserta alasannya; tambahkan **teknik evaluasi tambahan** nyata (uji otomatis **sapuan bit / *bit-flip sweep*** pada ciphertext, IV, tag GCM, & signature `Ed25519`, plus **pemeriksaan statis** nol `Math.random()`, nol `===` pada HMAC, nol kunci privat di repo) di `tests/crypto-evaluation.test.ts`; dokumentasikan keterbatasannya di `EVALUASI.md`. | `tests/crypto-evaluation.test.ts`, `EVALUASI.md` |
| **F4. Hasil uji akhir** *(15 poin)* | Uji kripto masih tersebar di 2–3 perintah. | Tambahkan skrip satu perintah **`npm run test:kripto`** di `package.json` agar penilai dapat mengulang 100% uji kriptografi + uji kritis dari klon bersih tag `v1.0` dengan satu perintah tanpa perlu DB, serta pastikan hasil di `EVALUASI.md` & laporan 100% cocok dengan keluaran aktual. | `package.json` (`test:kripto`), `EVALUASI.md`, `README.md` |
| **F5. Perbaikan & uji ulang** *(10 poin)* | Riwayat perbaikan Tugas 1–3 sudah ada (`hex.ts`, pure HKDF, Web Crypto HMAC, `Ed25519`), perlu dibingkai lengkap untuk siklus evaluasi `v1.0`. | Dokumentasikan alur **Temuan -> Prioritas -> Perbaikan -> Uji Ulang -> Regresi** (termasuk keputusan atas uji lama yang berubah, mis. penghapusan fallback `legacy-aes`, serta uji negatif bahwa perbaikan tidak membuka kelemahan baru) di `EVALUASI.md` & `CHANGELOG.md`. | `EVALUASI.md`, `CHANGELOG.md` |
| **F6. Batasan produk & risiko sisa** *(5 poin)* | Keterbatasan sudah ada secara naratif, belum diklasifikasikan ke 3 kategori rubrik 100%. | Klasifikasikan keterbatasan menjadi 3 kelompok tegas: **(1) Di luar model ancaman**, **(2) Keterbatasan yang diketahui** (`encryptionKeyHex` browser, KEK server, jam lokal `signed_at`, kesiapan *Post-Quantum Cryptography / ML-DSA FIPS 204*), dan **(3) Batas pengujian** — lengkap dengan dampak, alasan belum ditangani, & arah perbaikan. | `EVALUASI.md`, Laporan Kripto Bagian 6 |
| **F7. Dokumentasi rilis & laporan akhir** *(10 poin)* | Belum ada `ATTRIBUTION.md` di root, belum ada bukti DJKI, dan belum ada Laporan 8 Bagian PDF. | Lengkapi `ATTRIBUTION.md`, `LICENSE`, `README.md` (klon bersih -> jalankan -> `npm run test:kripto`), `KEPUTUSAN.md`, `AI_LOG.md`, bukti DJKI di `docs/ciptaan/`, dan susun **`NIM_Nama_FinalProjectKriptografi.pdf`** (tepat 8 bagian). | `docs/cryptography/FinalProject/Laporan_FinalProject_Kriptografi.md` (-> PDF), `ATTRIBUTION.md`, `docs/ciptaan/` |
| **F8. Pertanggungjawaban individual** *(15 poin)* | Perlu panduan demo 3 menit + tanya jawab 2 menit. | Siapkan naskah demo `v1.0` (±3 menit) + matriks prediksi **"Jika 1 pemeriksaan keamanan dihapus, uji mana yang langsung gagal?"** (mis. hapus cek `AAD` -> `UJI-07` & `B4-1` gagal; hapus strict hex -> `UJI-09` & `A3-4` gagal; hapus cek `compromisedAt` -> `B4-4` & `B4-5` gagal) serta pembedaan kontribusi sendiri vs pustaka vs AI. | `docs/perencanaan/panduan-teknis-final-project-v1.0.md` |

---

## 4. Inventaris Pembersihan Berkas Tidak Berkaitan dengan Proyek

Berdasarkan audit grep lintas repositori (28 Desember 2026):

### 4.1 Berkas Aman Dihapus (Opsi C1 — **SELESAI DIHAPUS pada Fase 0, 29 Des 2026**)
| Path | Ukuran | Alasan Penghapusan & Status |
| :--- | :---: | :--- |
| `notes/` (`modul-09-bukti.md`, `image*.png`) | ~3.76 MB | **[DIHAPUS]** Draf catatan sementara Modul 9, tidak dirujuk di dokumentasi mana pun, memperbesar ukuran repositori. |
| `docs/Latihan1.md` | 8.5 KB | **[DIHAPUS]** Berkas latihan pekan 1 yang tidak terkait rilis produk `v1.0`. |
| `SPECIFICATION.md` | 16.7 KB | **[DIHAPUS]** Dokumen spesifikasi lama (duplikat yang tergantikan oleh `docs/kebutuhan.md` & `docs/arsitektur.md`). |
| `docs/image.png` & `docs/PAW/image.png` | 465 KB | **[DIHAPUS]** Gambar lepas tidak dirujuk di berkas Markdown mana pun (`0` referensi grep). |
| `docs/api/redoc.html` | 349 KB | **[DIHAPUS]** Duplikat sementara dari `docs/api/index.html` (`docs/api/index.html` akan diperbarui langsung dari `openapi.yaml` `v1.0`). |
| `.DS_Store`, `docs/.DS_Store`, `docs/KKS/.DS_Store`, `docs/Tugas2/.DS_Store`, `security/.DS_Store` | ~35 KB | **[DIHAPUS]** Berkas metadata macOS lokal (sudah di `.gitignore`). |
| `app/(dashboard)/pasien/faskes/FaskesCatalogClient.tsx` | 408 LOC | **[DIPINDAH — Opsi 1]** Dipindah ke `features/faskes/components/{FaskesCatalogClient,FaskesCatalogCard,faskes-formatters}.ts(x)`. |

### 4.2 Berkas yang WAJIB Dipertahankan (Jangan Dihapus!)
- `docker/Dockerfile.before` — dirujuk langsung oleh 4 dokumen bukti KKS Tugas 2 (`sec-0.2`).
- `docs/api/index.html` — dirujuk oleh `docs/praktikum/modul08.md` (akan diregenerasi ulang dari `openapi.yaml` `v1.0`).
- Seluruh berkas `security/` dari Tugas 1–3 (`access-tests.md`, `lynis-*.txt`, `image-scan-*.txt`, `sbom.cdx.json`, `detection/`, `playbooks/`, dll.) — syarat wajib KKS Final Project Bagian 4 butir 1.
- Seluruh `docs/Tugas2/`, `docs/PAW/Tugas3/`, `docs/KKS/{Security,Tugas2,Tugas3}/`, `docs/cryptography/Tugas3/`, `docs/praktikum/`, & `docs/audit/` — arsip jejak historis `v0.1`–`v0.3`.

---

## 5. Arsitektur Modular SOLID & Domain-Driven (`KEP-06 — R1.5 + Opsi 1` — **SELESAI**)

Perombakan struktur telah **diselesaikan 100% pada Fase 0 (29 Desember 2026)** sehingga batas `app/` (routing), `features/` (logika bisnis + tampilan per domain), `components/` (UI reusable lintas-domain), dan `lib/` (infrastruktur inti & tipe global) sudah final sebelum penulisan `docs/arsitektur.md`, CI/CD, dan deployment.

### 5.1 Arsitektur Folder Aktual Pasca-Fase 0
```text
app/                              # Routing & Server Component shell saja (seluruh page dashboard/auth <= 66 LOC)
├── (auth)/                       # Rute autentikasi publik -> delegasi ke features/auth/{login,register}/
├── (dashboard)/                  # Rute 4 peran -> delegasi ke features/<domain>/...
└── api/v1/**/route.ts            # Thin re-export -> lib/api/handlers/ (60 berkas, 1 metode HTTP = 1 file)

features/<domain>/                # Domain-Driven Modular (100% berkas <= 350 LOC; kohesi tinggi)
├── actions.ts / *-actions.ts     # Server Actions ("use server") per tanggung jawab domain
├── queries.ts                    # Query baca server-only
├── <sub-fitur>/                  # Workspace, Form/Table/Modal, custom hooks (use*.ts), & view-model types lokal
└── policies/ (opsional)          # Aturan bisnis murni tanpa DB (mis. key-policy.ts)
# Domain aktif: auth, appointments, medical-records, referrals, keys, consent, audit, faskes, triage, tickets, dashboard, admin

components/                       # Komponen lintas domain tanpa logika bisnis
├── ui/                           # Modal, ConfirmModal, ToastBanner, LogoutModal, Breadcrumb, Skeleton, Icons
├── shared/                       # RoleNav (+ nav-config.ts OCP), BrandLogo, NetworkStatusBanner, PwaRegistrar, KartuCuaca, TombolKeluar
└── clinical/                     # print/*, calendar/*, VitalSignsTrendChart, SignatureVerificationBadge

lib/                              # Infrastruktur inti (3-Tier Boundary server-only / client / shared)
├── types/                        # Tipe entitas inti lintas-domain (faskes, patient, appointment, medical-record, admin, index)
├── crypto/                       # hex, hkdf, hmac, aes-text, aes-binary, aes, pem, canonical-payload, ed25519, key-wrapping, signature, index
├── api/openapi/                  # Pecahan spesifikasi OpenAPI 3.1 per domain (meta, components, paths-*, index)
├── api/handlers/**               # 60 berkas (1 metode HTTP = 1 berkas)
├── actions/                      # 100% fasad tipis re-export dari features/*/actions.ts (tanpa "use server" di barrel)
└── audit/, auth/, client/, db/, eksternal/, layanan/, server/, storage/, utils/, validations/

prisma/fixtures/                  # Data seed sintetis terpisah (demo-users, seed-master, seed-clinical, seed-admin)
```

### 5.2 Rincian 5 Batch Eksekusi (Semua Selesai & Terverifikasi)
Seluruh 5 batch telah selesai dan lulus penuh quality gate: `npx tsc --noEmit` (**0 error**), `npm run lint` (**0 error/warning**), `npm run test:run` (**6/6, 48/48 tes**), `npm run test:legacy` (**20/20, 155/155 tes** -> total **203/203 tes**), `npm run build` (**60/60 halaman**), `gitleaks dir` (**0 kebocoran**), **`0` berkas kode `> 500 LOC`**, **`0` berkas `features/` `> 350 LOC`**, dan **`0` impor `@/lib/db/mockData`** di kode produksi.

| Batch | Status | Cakupan yang Diselesaikan |
| :---: | :---: | :--- |
| **Batch 1** | **SELESAI** | **Hygiene `C1` + `lib/` SOLID 100%**: Hapus berkas `C1`; pecah `lib/db/mockData.ts` (`942 -> 35` LOC) -> `lib/types/*` + `prisma/fixtures/seed-*.ts`; pecah `lib/api/openapi-spec.ts` (`658 -> 4` LOC) -> `lib/api/openapi/*`; pecah `lib/crypto/{signature,aes}.ts`; pindahkan `lib/actions/{consent,audit,faskes,ticket,triage}.ts` ke `features/*/actions.ts` + fasad tipis. |
| **Batch 2** | **SELESAI** | **`components/` SOLID**: Pecah `RoleNav.tsx` (`nav-config.ts`), `PrintableMedicalResume.tsx` (`print/*`), & `DoctorCalendarSchedule.tsx` (`calendar/*`); pindahkan `KartuCuaca.tsx` & `TombolKeluar.tsx` ke `components/shared/` (+ re-export kompatibel). |
| **Batch 3** | **SELESAI** | **6 God Pages Pasien (`> 500 LOC`)**: Pecah `pasien/booking`, `pasien/rekam-medis`, `pasien/rekam-medis/[recordId]`, `pasien/consent`, `pasien/audit-log`, & `pasien/profil` menjadi thin `page.tsx` (`<= 13` LOC) + modul di `features/`. |
| **Batch 4** | **SELESAI** | **3 God Pages Nakes/Staf/Admin (`> 500 LOC`) + Operasional**: Pecah `nakes/pasien-lookup`, `staf/triase`, & `admin/siem-monitor`; buat `security/README.md`, `docs/evaluasi/README.md`, `docs/ciptaan/README.md`, & `scripts/smoke-test.mjs` (`+x`). |
| **Batch 5 (Opsi 1)** | **SELESAI** | **Pemisahan Fungsional 100% (16 Halaman & Komponen Aktif Tersisa)**: Ekstrak `auth/{login,register/pasien,register/nakes}`, `tickets/{pasien,admin}`, `referrals/{nakes,staf}`, `nakes/offline-sync`, `appointments/{staf,staf/assign-dpjp,nakes/jadwal}`, `faskes/{pasien/faskes,pasien/faskes/[faskesId],admin/faskes}`, & `admin/{overview,verifikasi-kyc,verifikasi-kyd}` ke `features/`; migrasi 100% sisa impor `@/lib/db/mockData` ke `@/lib/types`; selaraskan jalur uji inspeksi kode; dokumentasi lengkap di `docs/perubahan/refactor-solid-v1.0.md`. |

---

## 6. Peta Eksekusi Bertahap Menuju Rilis Bersama `v1.0`

> **Urutan Kritis**: Fase 0 (Refactor SOLID `R1.5` + pembersihan `C1`) diselesaikan lebih dulu, lalu **Fase 2 (`docs/kebutuhan.md`) WAJIB di-commit terlebih dahulu** sebelum Fase 5 (Evaluasi 4 Dimensi) dijalankan agar riwayat commit GitHub membuktikan kriteria penerimaan ditetapkan sebelum evaluasi (syarat skor 100% PAW F1).

| Fase | Status | Target Tanggal | Pekerjaan Utama | Pelaksana |
| :---: | :---: | :---: | :--- | :---: |
| **Fase 0 — Pembersihan `C1` & Refactor SOLID `R1.5 + Opsi 1` (Batch 1–5)** | **SELESAI** *(Terverifikasi 29 Des 2026)* | 29 Des 2026 | Eksekusi tuntas Batch 1 (`C1` + `lib/`), Batch 2 (`components/`), Batch 3 (6 God Pages Pasien), Batch 4 (3 God Pages Nakes/Staf/Admin + `smoke-test.mjs` + mini README), & Batch 5 Opsi 1 (16 halaman/komponen aktif tersisa + 0 impor `mockData`). Lulus `tsc 0`, `lint 0`, `203/203` Vitest, `60/60` build, `0` Gitleaks; tercatat di `docs/perubahan/refactor-solid-v1.0.md`. *(Siap di-commit pengguna)* | Agen + Verifikasi Terminal |
| **Fase 1 — CI/CD, Docker Hardening & Evaluasi Kripto (`H1`)** | **SELESAI** *(Terverifikasi 29 Des 2026)* | 29 Des 2026 | Dibuat `.github/workflows/ci.yml` (4 job: `quality-and-unit`, `integration-postgres`, `build-and-openapi`, `security-scan` dengan rahasia ephemeral `openssl rand -hex 32`); `Dockerfile` ke `npm ci` + resource & log limits di `docker-compose.yml`; `vitest.kripto.config.mts`, `tests/crypto-evaluation.test.ts` (`CRIT-01..06` *bit-flip sweep* & audit statis), & `npm run test:kripto` (**28/28 tes offline**); `e2e/his-core.spec.ts`; dukungan origin HTTPS Vercel `D1` di `lib/auth.ts` & `.env.example`. Lulus `209/209` Vitest + `60/60` build + `0` Gitleaks. | Agen + Verifikasi Terminal |
| **Fase 2 — Kunci Dokumen Kebutuhan, Arsitektur & Atribusi** | **SELESAI** *(Terverifikasi 29 Des 2026)* | 29–30 Des 2026 | Dibuat `docs/kebutuhan.md` (`K-01..K-25` + kriteria penerimaan terukur), `docs/arsitektur.md` (arsitektur pasca-`R1.5 + Opsi 1` & 6 kontrak antarmuka Web–Kripto–KKS `INT-01..06`), `ATTRIBUTION.md` di root, sinkronisasi OpenAPI `1.0.0`, & regenerasi `docs/api/index.html` (`357 KiB`, Redocly `0` error). **Wajib di-commit tersendiri oleh pengguna sebelum Fase Evaluasi (PAW F1).** | Agen + Commit Pengguna |
| **Fase 3 — Deployment HTTPS Publik (`D1`: Vercel + Neon)** | **SIAP DEPLOY** *(Kode & konfigurasi selesai `2 Jan 2027`; tinggal klik deploy di Vercel + isi hasil live)* | 2 Jan 2027 | Sudah dibuat `prisma/seed-prod.ts` (`KEP-07` Opsi P1, nol password hardcode, fail-closed), `vercel.json` (`npm run vercel-build`), HSTS kondisional `VERCEL=1` di `next.config.ts`, log SIEM `WARN` blokir demo login di `features/auth/session-actions.ts`, dan panduan/log `docs/evaluasi/deployment-v1.0.md`. **Aksi pengguna**: Import repo di `vercel.com` -> tambah `Storage -> Neon Postgres` -> set 5 env -> `npm run db:seed:prod` -> jalankan `smoke-test.mjs` & `cek-header.mjs`. | Pengguna (Vercel + Neon) + Agen (Selesai) |
| **Fase 4 — Asesmen KKS, MITRE ATT&CK, Kebijakan & Uji Ulang** | **SELESAI** *(Terverifikasi `2 Jan 2027`; tinggal scan Trivy/TLS Docker `v1.0` opsional saat Docker Desktop nyala)* | 2–3 Jan 2027 | Selesai: `security/attack-scenarios.md` (3 skenario MITRE ATT&CK), `security/pentest-scope-authorization.md`, asesmen nyata **Sebelum vs Sesudah** (`security/pentest/{before-assessment,after-retest,backup-restore,npm-audit,siem-self-test}-2027-01-02.txt`), `security/vulnerability-assessment.md` (CVSS v4.0: `VULN-01` High `7.7` bypass rate limit `X-Forwarded-For`, `VULN-02` Medium `'unsafe-eval'` CSP, `VULN-03` Medium `Cache-Control: no-store` & COOP/CORP, `VULN-04` Low header duplikat Nginx -> **4/4 DITUTUP & DIRETEST** + 3 residual risk `RES-01..03`), `security/retest-and-control-effectiveness.md`, `security/security-policy.md` (8 pasal + roadmap `REM-01..05`), & pemutakhiran `docs/keterlacakan.md` (`v1.0`). | Agen + Verifikasi Lokal |
| **Fase 5 — Evaluasi 4 Dimensi (SUS 5 Orang), Perbaikan & DJKI** | **BERIKUTNYA** | 2–6 Jan 2027 | Pengguna jalankan pengukuran **nyata** (SUS Indonesia 5 responden, Lighthouse Chrome DevTools pada URL Vercel publik, cek fungsionalitas & keamanan); dokumentasikan di `docs/evaluasi/`; perbaiki temuan nyata & uji regresi; mutakhirkan `docs/keterlacakan.md`, `EVALUASI.md`, `docs/keamanan.md`, `README.md`, `AI_LOG.md`, `CHANGELOG.md`, `package.json` (`1.0.0`); **ajukan pencatatan ciptaan ke DJKI e-Hak Cipta** (a.n. Michael Alexander Newton) & simpan bukti (PII disamarkan) di `docs/ciptaan/`. | Pengguna (SUS, Lighthouse, DJKI) + Agen (Perbaikan & Dokumen) |
| **Fase 6 — Rilis `v1.0`, Laporan PDF & Presentasi** | Belum | 2 Jan 2027 | Merge `final-project/v1.0` ke `main`, pastikan **CI hijau pada commit `v1.0`**, buat **tag `v1.0` + GitHub Release `v1.0`**, susun 3 draf Laporan Final Project (KKS 7 Bab, Kriptografi 8 Bagian `105224017_MichaelAlexanderNewton_FinalProjectKriptografi.pdf`, PAW) + Outline Slide Presentasi untuk diekspor ke PDF/PPTX, lalu unggah berurutan: **KKS (<= 3 Jan)**, **Kriptografi (<= 6 Jan)**, **PAW (<= 9 Jan 04.59 WIB)**. | Agen (Draf Markdown) + Pengguna (Export PDF, Tag `v1.0`, Unggah Moodle) |

---

## 7. Dokumen Pendamping

Langkah-langkah operasional rinci untuk seluruh aktivitas teknis yang dijalankan langsung oleh pengguna (Deployment HTTPS Gratis, CI/CD, Pentest & CVSS v4.0, SUS Indonesia, Lighthouse, DJKI e-Hak Cipta, dan Gladi Demo Pekan 16) terdokumentasi terpisah di:
- [`docs/perencanaan/panduan-teknis-final-project-v1.0.md`](./panduan-teknis-final-project-v1.0.md)
