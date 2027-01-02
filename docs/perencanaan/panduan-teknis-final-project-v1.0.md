# Panduan Teknis Pelaksanaan Final Project (`v1.0`) — JagaMedis

Dokumen ini menjadi panduan praktis langkah demi langkah untuk seluruh aspek teknis, pengujian nyata, deployment HTTPS gratis, pengajuan Hak Cipta DJKI, dan demonstrasi Pekan 16 bagi ketiga mata kuliah (**KKS**, **Kriptografi**, dan **PAW**) pada rilis tunggal **`v1.0`**.

> **Aturan Integritas**: Seluruh angka pengujian, tangkapan layar, skor SUS, metrik Lighthouse, keluaran pemindaian, dan bukti DJKI wajib diambil dari eksekusi nyata pada lingkungan uji/produksi Anda sendiri dengan **data sintetis** (nol data pribadi nyata).
> **Keputusan Aktif**: `D1` (Vercel Free + Neon PostgreSQL Free), `C1` (pembersihan aman — **selesai**), `H1` (CI/CD & hardening terarah), `R1.5 + Opsi 1` (100% Domain-Driven SOLID Separation, 5 Batch — **selesai**), SUS **5 responden nyata**, Pencipta **Michael Alexander Newton** (NIM **`105224017`**).

---

## 0. Status Fase 0 (`SELESAI`) & Peta Kerja Development Tim (`Domain-Driven`)

Fase 0 (pembersihan `C1` + refactor SOLID `R1.5` & pemisahan fungsional 100% `Opsi 1`) telah selesai dan lulus penuh pada **29 Desember 2026** (`tsc`: `0`, `eslint`: `0`, `test:run`: `48/48`, `test:legacy`: `155/155` -> total **203/203 tes**, `next build`: **60/60 halaman**, `gitleaks dir`: **0 kebocoran**, **0 berkas `features/` > 350 LOC**, **0 impor `@/lib/db/mockData`** di kode produksi).

### Peta Lokasi Kerja Saat Development & Maintenance
Gunakan acuan berikut saat menambah fitur, memperbaiki bug (Fase 1–6), atau berkolaborasi dalam tim:

| Kebutuhan Pengembangan | Lokasi Kerja Baku |
| :--- | :--- |
| Tambah / ubah logika & UI suatu fitur | `features/<domain>/...` (`auth`, `appointments`, `medical-records`, `referrals`, `keys`, `consent`, `audit`, `faskes`, `triage`, `tickets`, `dashboard`, `admin`) — jaga setiap file **<= 350 LOC**. |
| Tambah rute halaman baru | Pembungkus tipis di `app/(auth)/` atau `app/(dashboard)/` yang langsung mendelegasikan ke workspace di `features/`; jika masuk sidebar, daftarkan di `components/shared/nav-config.ts`. |
| Tambah / ubah REST API v1 | Validasi di `lib/validations/api/<domain>.ts`, handler **1 metode HTTP = 1 file** di `lib/api/handlers/<domain>/`, re-export tipis di `app/api/v1/**/route.ts`, dan kontrak di `lib/api/openapi/paths-*.ts` + `docs/api/openapi.yaml`. |
| Tambah tipe TypeScript | Dipakai **>= 2 domain / API / seed** -> `lib/types/*`; khusus **1 fitur** (view-model, props, konstanta UI) -> `features/<domain>/**/types.ts`. |
| Tambah komponen UI umum | `components/ui/` (primitif), `components/shared/` (lintas-peran), atau `components/clinical/` (klinis lintas-fitur). |
| Ubah skema database | `prisma/schema.prisma` -> `npx prisma migrate dev` -> `npx prisma generate` -> `npm run db:test` -> sinkron `prisma/seed.ts` & `docs/PAW/database.md`. |

### Gerbang Verifikasi Wajib Sebelum Setiap Commit
```bash
npx tsc --noEmit
npm run lint
npm run test:run
npm run test:legacy
npm run build
```
- **Aturan kompatibilitas**: Seluruh modul kriptografi hasil pecahan (`pem.ts`, `ed25519.ts`, `key-wrapping.ts`, `canonical-payload.ts`, `aes-text.ts`, `aes-binary.ts`) tetap diekspor seragam melalui `lib/crypto/index.ts`, tipe inti melalui `lib/types/index.ts` (+ facade kompatibel `lib/db/mockData.ts`), dan Server Actions melalui `features/*/actions.ts` (+ facade `lib/actions/*` tanpa `"use server"` di barrel).

---

## 1. Panduan Deployment HTTPS Publik Gratis (PAW F5 & KKS Sub-CPMK 4 — Keputusan Terkunci: `D1`)

### Mengapa GitHub Pages Tidak Bisa Dipakai?
GitHub Pages hanya melayani berkas statis (HTML/CSS/JS). JagaMedis menggunakan **Next.js 16 App Router Server Components**, **41 Route Handlers (`/api/*`)**, **Better Auth (session DB)**, dan **PostgreSQL 17**, sehingga wajib memakai layanan yang mendukung runtime Node.js + PostgreSQL + HTTPS.

### Perbandingan 3 Opsi Gratis untuk JagaMedis `v1.0`

| Kriteria | Opsi D1: Vercel Free + Neon PostgreSQL Free *(Paling Cepat & Stabil)* | Opsi D2: VPS Gratis (GCP `e2-micro` / Oracle Cloud Free) + Docker + Caddy | Opsi D3: Render / Koyeb Container Free + Neon PostgreSQL |
| :--- | :--- | :--- | :--- |
| **Biaya & Kartu Kredit** | **Gratis**, umumnya tanpa kartu kredit | **Gratis** (*Always Free*), wajib kartu verifikasi akun cloud | **Gratis**, Render tanpa kartu; Koyeb kadang perlu verifikasi |
| **HTTPS Otomatis** | Otomatis (`*.vercel.app`, TLS 1.3 + HSTS) | Otomatis via Caddy + Let's Encrypt (pakai domain gratis `sslip.io` / DuckDNS) | Otomatis (`*.onrender.com` / `*.koyeb.app`) |
| **Keandalan saat Demo** | Sangat stabil, **tidak pernah *sleep*** | Sangat stabil (24/7), tetapi `e2-micro` hanya 1 GB RAM (image harus di-build di GitHub Actions -> GHCR, bukan build di VPS) | Render free mengalami ***cold-start* ~50 detik** jika tidak diakses 15 menit |
| **Migrasi Prisma** | Otomatis lewat build command (`npx prisma migrate deploy && npm run build`) | Otomatis lewat `docker/ensure-migrations.mjs` saat container `app` start | Otomatis lewat `docker/ensure-migrations.mjs` |
| **Kesesuaian KKS** | Memenuhi PAW HTTPS publik; bukti container/VM KKS memakai stack Docker & Lima lokal | **Tertinggi**: PAW HTTPS publik dan stack container KKS berada di 1 server publik yang sama | Memakai `Dockerfile` non-root kita langsung di cloud |

### 1.1 Langkah Teknis Opsi D1 (Vercel Free + Neon PostgreSQL Free)
1. **Siapkan PostgreSQL 17 Gratis di Neon (`neon.tech`)**:
   - Buat project `jagamedis-v1` (region terdekat, mis. `ap-southeast-1` Singapore).
   - Salin `DATABASE_URL` (connection string pooled/direct dengan `?sslmode=require`).
2. **Import Repositori GitHub ke Vercel (`vercel.com`)**:
   - Pilih repo `Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber`, branch produksi `main`.
   - Atur **Build Command**: `npx prisma generate && npx prisma migrate deploy && npm run build`.
3. **Setel Environment Variables di Dashboard Vercel** *(jangan pernah simpan di Git)*:
   - `DATABASE_URL` = URL PostgreSQL Neon
   - `BETTER_AUTH_SECRET` = hasil `openssl rand -hex 32`
   - `BETTER_AUTH_URL` = `https://<nama-proyek>.vercel.app`
   - `SIGNING_KEY_WRAP_SECRET` = hasil `openssl rand -hex 32` (64 karakter hex)
   - `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` = `false` *(atau `true` hanya bila diperlukan demo cepat dengan catatan risiko eksplisit; untuk evaluasi/demo disarankan akun uji sintetis dengan password standar yang dicantumkan di teks daring Moodle)*
   - `CUACA_API_URL` = `https://api.open-meteo.com/v1/forecast`
4. **Bootstrap Database Produksi Bersih ke Neon (`KEP-07` — Tanpa Akun Demo Hardcode)**:
   - Jangan jalankan `prisma/seed.ts` (khusus development/lokal) pada database produksi jika ingin DB bersih dari akun demo `budi`/`dr_andi`/`suster_maya`/`admin`.
   - Sebagai gantinya, gunakan skrip khusus produksi `prisma/seed-prod.ts` (yang akan disiapkan pada awal Fase 3) dengan kredensial kuat dari environment variable (`ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`), dan pastikan `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` di Vercel:
   ```bash
   # Contoh bootstrap DB produksi bersih (hanya Admin dari env; tanpa password hardcode di repo)
   DATABASE_URL="<NEON_DATABASE_URL>" \
   SIGNING_KEY_WRAP_SECRET="<KEK_PROD>" \
   ADMIN_BOOTSTRAP_EMAIL="admin@jagamedis.local" \
   ADMIN_BOOTSTRAP_PASSWORD="<PASSWORD_KUAT_ACAK>" \
   npx tsx prisma/seed-prod.ts
   ```
   - **Perbedaan Profil Lingkungan (1 Repositori, 1 Tag `v1.0`)**:
     - **Development / Lokal**: `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` + `prisma/seed.ts` (data sintetis lengkap & 4 akun demo untuk pengembangan dan 209 tes otomatis).
     - **Deployment Produksi (Vercel + Neon)**: `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` + `prisma/seed-prod.ts` (DB bersih hanya menyisakan Admin bootstrap; akun uji untuk dosen/SUS dibuat terpisah lewat UI registrasi + verifikasi Admin atau flag env opsional tanpa data pribadi nyata).
5. **Verifikasi Live HTTPS (1-Perintah Smoke Test + Header Check)**:
   ```bash
   node scripts/smoke-test.mjs https://<nama-proyek>.vercel.app
   node scripts/cek-header.mjs https://<nama-proyek>.vercel.app
   ```

### 1.2 Langkah Teknis Opsi D2 (VPS Gratis GCP `e2-micro` / Oracle Cloud + Docker + Caddy)
1. Buat VM Ubuntu 22.04/24.04 LTS dengan SSH Key-Only (`PermitRootLogin no`, `PasswordAuthentication no`), jalankan `./scripts/harden-os.sh` (UFW hanya buka `22`, `80`, `443`).
2. Gunakan domain gratis berbasis IP publik: `<IP_VPS_DENGAN_DASH>.sslip.io` (contoh: `34-101-12-34.sslip.io`, otomatis resolve ke IP VPS tanpa beli domain).
3. Pasang Docker Engine + Docker Compose plugin di VPS.
4. Ganti reverse proxy pada `docker-compose.prod.yml` memakai **Caddy** (`caddy:2-alpine`) pada port `80` & `443` dengan `Caddyfile`:
   ```caddy
   <DOMAIN_ANDA>.sslip.io {
     encode gzip
     header Strict-Transport-Security "max-age=31536000; includeSubDomains"
     reverse_proxy app:3000
   }
   ```
   Caddy otomatis menerbitkan & memperbarui sertifikat **Let's Encrypt TLS 1.3** dalam hitungan detik.
5. Jika memakai `e2-micro` (RAM 1 GB), bangun image di GitHub Actions -> push ke `ghcr.io/<username>/jagamedis:v1.0`, lalu di VPS cukup jalankan `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`.

---

## 2. Panduan CI/CD GitHub Actions & Rilis `v1.0`

Workflow CI (`.github/workflows/ci.yml`) akan dijalankan otomatis pada setiap `push` dan `pull_request` ke `main` dengan 4 job terverifikasi:
1. **`quality-and-unit`**: `npm ci`, `npx prisma generate`, `npm run lint`, `npx tsc --noEmit`, `npm run test:kripto`, & `npm run test:unit`.
2. **`integration-postgres`**: menyalakan service container `postgres:17-alpine` (`produk_test`), menjalankan `prisma migrate deploy`, lalu `npm run test:integrasi` & subset API integration.
3. **`build-and-openapi`**: validasi `docs/api/openapi.yaml` via `@redocly/cli lint` dan `npm run build` (tanpa rahasia nyata).
4. **`security-scan`**: `gitleaks` (menggunakan `.gitleaks.toml`) & `npm audit --omit=dev --audit-level=high`.

### Cara Membuat Tag `v1.0` & GitHub Release `v1.0` (Setelah Semua Evaluasi & Perbaikan Selesai)
```bash
git checkout main && git pull origin main
# Pastikan CI pada commit HEAD di GitHub berstatus HIJAU (passed)
git tag -a v1.0 -m "JagaMedis v1.0 — Unified Final Project Release (PAW, Kriptografi, KKS)"
git push origin v1.0
```
Lalu di GitHub (`Releases -> Draft a new release`):
- Pilih tag `v1.0`, judul **`JagaMedis v1.0 — Rilis Final Project Terpadu`**, isi catatan rilis (ringkasan produk, fitur utama, perubahan dari `v0.3`, tautan URL HTTPS, dan cara verifikasi), lalu klik **Publish release**.

---

## 3. Panduan Uji Penetrasi Terbatas & Asesmen CVSS v4.0 (KKS Sub-CPMK 6)

> **Etika Pengujian**: Pengujian keamanan HANYA dilakukan pada instance JagaMedis milik Anda sendiri (`http://localhost:3000` / `https://127.0.0.1:8443` / URL deployment Anda sendiri) setelah formulir izin & lingkup di `security/pentest-scope-authorization.md` ditandatangani/diisi.

### 3.1 Rangkaian Pemeriksaan Nyata yang Dijalankan
1. **Dynamic Application Security Testing (DAST) — OWASP ZAP Baseline (via Docker, gratis)**:
   ```bash
   mkdir -p security/pentest
   docker run --rm -v "$(pwd)/security/pentest:/zap/wrk:rw" \
     ghcr.io/zaproxy/zaproxy:stable zap-baseline.py \
     -t https://<URL_DEPLOY_ANDA_ATAU_HOST_DOCKER> \
     -r zap-baseline-report.html -J zap-baseline-report.json || true
   ```
2. **Uji Manual Terarah OWASP API & Web (simpan keluaran ke `security/pentest/`)**:
   - **Header & TLS**: `node scripts/cek-header.mjs <URL>` & `./scripts/collect-kks-tugas3-evidence.sh` (TLS 1.3, penolakan TLS 1.1, HSTS, port `3000`/`5432` tertutup).
   - **Auth & Brute-Force**: `./security/detection/simulate-attacks.sh` (verifikasi `401 -> 429` + `Retry-After`).
   - **BOLA / IDOR & BFLA**: `npx vitest run tests/access-control.test.ts` + `curl` lintas pengguna pada `/api/v1/medical-records/{id}` & `/api/v1/items/{id}`.
   - **Supply Chain & Secrets**: `docker build -t jagamedis:v1.0 .`, `trivy image --severity CRITICAL,HIGH jagamedis:v1.0 > security/image-scan-v1.0.txt`, dan `gitleaks detect --source . --no-banner --no-color --redact --report-format json --report-path security/gitleaks.json`.
   - **Backup & Restore Terbaru**: `./scripts/backup-restore-test.sh` (catat waktu RTO riil & checksum SHA-256).
3. **Penilaian Skor CVSS v4.0**:
   - Setiap temuan nyata (termasuk temuan yang ditemukan ZAP, audit CSP `'unsafe-inline'`, in-memory rate limiter, ketiadaan MFA, atau risiko residual `RSK-02`) dihitung skornya menggunakan kalkulator resmi **FIRST CVSS v4.0** (`https://www.first.org/cvss/calculator/4.0`), dicatat vektor lengkapnya (`CVSS:4.0/AV:.../AC:.../AT:.../PR:.../UI:.../VC:.../VI:.../VA:.../SC:.../SI:.../SA:...`), lalu ditentukan statusnya (**Ditutup + Bukti Retest** atau **Diterima sebagai Residual Risk dengan Justifikasi**).

---

## 4. Panduan Evaluasi Empat Dimensi (PAW F6 — `docs/evaluasi/`)

### 4.1 Dimensi 1 — Evaluasi Fungsionalitas
- Uji setiap ID kebutuhan (`K-01..K-N`) pada `docs/kebutuhan.md` terhadap URL rilis `v1.0` memakai kombinasi Vitest, Playwright, dan uji manual terdokumentasi.
- Hitung persentase pemenuhan: `(Jumlah Kriteria Lulus / Total Kriteria) x 100%` (syarat wajib >= 80%).

### 4.2 Dimensi 2 — Evaluasi Usability (SUS Bahasa Indonesia — Sharfina & Santoso, 2016)
1. **Prosedur**:
   - Rekrut minimal **5 responden nyata** (jangan dibantu saat mengerjakan tugas; bila ada responden teman sekelas/klinik produk, pisahkan kelompoknya di tabel hasil).
   - Berikan **skenario tugas yang seragam** (mis. 1. Login akun pasien uji, 2. Cari faskes & pesan jadwal, 3. Buka rekam medis terenkripsi & cek consent, 4. Login akun dokter uji & lihat jadwal / verifikasi kunci digital).
   - Segera setelah selesai, responden mengisi **10 butir pernyataan SUS Bahasa Indonesia** skala `1` (Sangat Tidak Setuju) s.d. `5` (Sangat Setuju) — redaksi baku Sharfina & Santoso (2016) tanpa mengubah makna:
     1. Saya berpikir akan menggunakan sistem ini lagi.
     2. Saya merasa sistem ini rumit untuk digunakan.
     3. Saya merasa sistem ini mudah digunakan.
     4. Saya membutuhkan bantuan dari orang lain atau teknisi dalam menggunakan sistem ini.
     5. Saya merasa fitur-fitur sistem ini berjalan dengan semestinya.
     6. Saya merasa ada banyak hal yang tidak konsisten (tidak serasi pada sistem ini).
     7. Saya merasa orang lain akan memahami cara menggunakan sistem ini dengan cepat.
     8. Saya merasa sistem ini membingungkan.
     9. Saya merasa tidak ada hambatan dalam menggunakan sistem ini.
     10. Saya perlu membiasakan diri terlebih dahulu sebelum menggunakan sistem ini.
2. **Rumus Perhitungan per Responden**:
   - Butir ganjil (1, 3, 5, 7, 9): `skor_butir = jawaban - 1`
   - Butir genap (2, 4, 6, 8, 10): `skor_butir = 5 - jawaban`
   - `Skor SUS = (jumlah seluruh 10 skor_butir) x 2.5` (rentang `0–100`; **bukan persentase**).
3. **Interpretasi (Bangor, Kortum, & Miller, 2009)**:
   - Laporkan `n`, **rerata**, **rentang (min–maks)**, kategori adjektif (`< 50.9` Poor, `50.9–71.4` OK, `71.4–85.5` Good, `85.5–90.9` Excellent, `>= 90.9` Best Imaginable), catatan pengamatan, dan keterbatasan ukuran sampel.

### 4.3 Dimensi 3 — Evaluasi Performa (Lighthouse Lab — Chrome DevTools)
1. Buka **Google Chrome mode Incognito** (tanpa ekstensi browser agar hasil bersih).
2. Buka URL publik rilis `v1.0` untuk halaman utama (`/`, `/login`, dan halaman dashboard utama seperti `/pasien/faskes`).
3. Buka **DevTools -> Tab Lighthouse**:
   - Mode: **Navigation (Default)**
   - Categories: **Performance, Accessibility, Best Practices, SEO**
   - Device: jalankan **Mobile** dan **Desktop** (disarankan 3 kali run per halaman, ambil median).
4. **Catat kondisi pengujian wajib**: versi Chrome, OS/perangkat, emulasi jaringan/CPU bawaan Lighthouse, mode, URL persis, tanggal, dan jumlah run.
5. **Catat metrik lab**: Skor Performance & Accessibility, **LCP** (acuan `<= 2.5 s`), **TBT/INP** (acuan INP `<= 200 ms`), **CLS** (acuan `<= 0.1`), dan jelaskan secara eksplisit bahwa **data Lighthouse adalah data laboratorium (*lab data*), bukan data pengalaman pengguna nyata (*field data*)**. Simpan tangkapan layar atau JSON report di `docs/evaluasi/`.

### 4.4 Dimensi 4 — Evaluasi Keamanan
- Jalankan ulang uji negatif (`access-control.test.ts`, `public-key-crypto.test.ts`, `crypto.test.ts`, `simulate-attacks.sh`, `gitleaks`, `npm audit --omit=dev`) pada rilis `v1.0` dan laporkan per kategori OWASP Top 10:2025 beserta risiko residual.

---

## 5. Panduan Evaluasi Kriptografi & Uji Kritis (Kriptografi F3, F4, F8)

1. **Verifikasi dari Klon Bersih (1 Perintah — Target F4 100%)**:
   ```bash
   git clone --branch v1.0 --depth 1 https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber.git jagamedis-v1-verify
   cd jagamedis-v1-verify
   npm ci
   npm run test:kripto
   ```
   Perintah `npm run test:kripto` akan menjalankan seluruh uji kriptografi offline (tanpa memerlukan PostgreSQL): `tests/crypto.test.ts`, `tests/public-key-crypto.test.ts`, dan `tests/crypto-evaluation.test.ts` (termasuk **sapuan bit / *bit-flip sweep*** otomatis dan **pemeriksaan statis** nol `Math.random()` & nol `===` pada HMAC).
2. **Panduan Tanya Jawab Prediksi Kerusakan (Target F8 100%)**:
   Siapkan jawaban lugas saat dosen bertanya *"Apa yang terjadi jika 1 baris pemeriksaan ini dihapus?"*:
   - Jika validasi `AAD` pada `AES-256-GCM` dihapus -> penyerang dapat menukar ciphertext antar pasien (*record swapping*), dan uji kritis **`UJI-07`** serta **`B4-1`** langsung gagal.
   - Jika `isValidHex()` strict Fail-Closed dihapus -> input karakter non-hex terkoersi diam-diam menjadi byte `0x00` (`NaN -> 0`), dan uji kritis **`UJI-09`** serta **`A3-4`** langsung gagal.
   - Jika `crypto.subtle.verify("HMAC", ...)` diganti operator `===` -> muncul celah *timing side-channel* (`CWE-208`), dan uji kritis **`UJI-10`** + pemeriksaan statis langsung gagal.
   - Jika evaluasi `compromisedAt` di `evaluateSigningKeyLifecycle()` dihapus -> dokumen palsu yang ditandatangani pasca-kompromi kunci dokter tetap dianggap sah, dan uji kritis **`B4-4`** serta **`B4-5`** langsung gagal.

---

## 6. Panduan Pengajuan Pencatatan Ciptaan DJKI (`e-hakcipta.dgip.go.id`)

> **Kritis**: Pengajuan dilakukan **SATU KALI** untuk produk bersama **JagaMedis `v1.0`** (jenis ciptaan: **Program Komputer**), dan bukti pengajuannya dipakai bersama untuk KKS, Kriptografi, dan PAW. Tanpa bukti pengajuan, **PAW F8 & Kriptografi F7 maksimal tingkat 40%**!

### Berkas yang Perlu Disiapkan (Kita Simpan Drafnya di `docs/ciptaan/`)
- **Identitas Ciptaan**: Judul (`JagaMedis — Sistem Informasi Rekam Medis Elektronik Offline-First Berbasis Kriptografi`), Pencipta **Michael Alexander Newton** (NIM `105224017`), versi `v1.0`, tanggal pengumuman pertama (tanggal rilis `v1.0`), uraian singkat ciptaan.
2. **Contoh Ciptaan (PDF)**: Manual penggunaan singkat (alur 4 peran + tangkapan layar aplikasi `v1.0`) + cuplikan kode sumber orisinal (mis. halaman awal & akhir kode inti aplikasi/kriptografi sesuai batas unggah PDF DJKI).
3. **Surat Pernyataan & Pengalihan Hak (bila relevan)**: Mengikuti format terbaru di portal `e-hakcipta.dgip.go.id` (bermaterai sesuai ketentuan DJKI; dosen dan universitas tidak otomatis menjadi pencipta atau pemegang hak kecuali ada kebijakan resmi universitas yang berlaku).
4. **KTP Pencipta / Pemegang Hak**: Hanya diunggah ke portal resmi DJKI — **JANGAN pernah dimasukkan ke repositori GitHub!**
5. **Bukti Pengajuan untuk Repositori & Moodle**:
   - Setelah permohonan diajukan di `e-hakcipta.dgip.go.id` (dan kode billing / nomor permohonan terbit), ambil **tangkapan layar atau PDF tanda terima pengajuan**.
   - **Samarkan (sensor/blur) seluruh PII** (NIK, alamat rumah, nomor HP, email pribadi bila perlu) sebelum menyimpan salinan ter-sensor di `docs/ciptaan/bukti-pengajuan-djki.pdf` dan mengunggahnya ke Moodle.

---

## 7. Checklist Gladi Demonstrasi Pekan 16

1. **Demonstrasi KKS**:
   - Tunjukkan DFD + `RSK-01..05` (1 menit).
   - Jalankan 1 alur terintegrasi Web + Kripto + KKS (login Dokter -> input/verifikasi RME AEAD + `Ed25519` -> coba akses BOLA ditolak `403` + muncul di `/admin/siem-monitor`).
   - **Picu 1 peringatan langsung & tangani sesuai Playbook**: jalankan `./security/detection/simulate-attacks.sh` (memicu `401 -> 429` & `RULE-01`) atau cabut kunci `COMPROMISED` di `/nakes/kunci-digital` (`PB-03`) lalu jalankan `node security/detection/evaluate-logs.mjs --self-test`.
   - Siap membuka bukti uji **baris acak mana pun di `docs/keterlacakan.md` dalam < 1 menit**.
   - Paparkan 1 skenario MITRE ATT&CK, temuan CVSS v4.0 + retest, kebijakan keamanan, & residual risk.
2. **Demonstrasi Kriptografi (±3 menit demo + ±2 menit tanya jawab)**:
   - Jalankan `npm run test:kripto` dari tag `v1.0` (tunjukkan seluruh uji kritis lulus).
   - Tunjukkan lokasi penyimpanan kunci di luar repo (`.env` / Vercel Env / Docker Secret, `0` leak Gitleaks) dan UI `/nakes/kunci-digital` (rotasi & kompromi `Ed25519`) + badge verifikasi pada RME/Rujukan.
   - Siap menjawab justifikasi `Ed25519` & `AES-256-GCM+HKDF`, keterbatasan, serta prediksi uji yang gagal bila 1 kontrol dihapus.
3. **Demonstrasi PAW**:
   - Buka URL HTTPS publik `v1.0` di browser (tunjukkan login akun uji sintetis, alur utama, Open-Meteo `KartuCuaca`, & `/api/v1/openapi.json`).
   - Tunjukkan run GitHub Actions CI hijau pada commit tag `v1.0` dan GitHub Release `v1.0`.
   - Paparkan hasil nyata Evaluasi 4 Dimensi (Fungsionalitas >=80%, SUS, Lighthouse lab, Keamanan) & perbaikan yang diterapkan.
