# CHANGELOG — JagaMedis

Semua perubahan besar pada proyek JagaMedis (sebelumnya Resilio-Health) didokumentasikan di sini.

---

## [final-project/v1.0 — Fase 4] - 2027-01-02 — Asesmen Kerentanan (CVSS v4.0), Remediasi `VULN-01..04`, Retest Sebelum vs Sesudah, MITRE ATT&CK, & Kebijakan Keamanan (`KKS v1.0`)

### Perbaikan Keamanan Nyata (Penutupan `VULN-01` s.d. `VULN-04`)
- **`VULN-01` (High, CVSS 4.0 `7.7` — Rate-Limit Bypass via `X-Forwarded-For`)**: Menerapkan **dual-key rate limiting** (per-IP **dan** per-email/identifier target independen dari `X-Forwarded-For`) pada `app/api/auth/[...all]/route.ts` & `lib/api/services/session-service.ts`. Uji ulang (`PROBE-3`) membuktikan 7 permintaan berotasi IP berubah dari `401 x7` menjadi **`401 x5 -> 429 x2`**.
- **`VULN-02` (Medium, CVSS 4.0 `5.1` — `'unsafe-eval'` pada CSP Produksi)**: Menghapus `'unsafe-eval'` dari `script-src` saat `NODE_ENV === "production"` pada `next.config.ts` (hanya aktif saat `next dev`).
- **`VULN-03` (Medium, CVSS 4.0 `4.8` — Ketiadaan `Cache-Control: no-store` & Isolasi `COOP`/`CORP`)**: Menambahkan `Cache-Control: no-store, private` pada `/api/v1/:path*` & `/api/auth/:path*` serta `Cross-Origin-Opener-Policy: same-origin` & `Cross-Origin-Resource-Policy: same-origin` di `next.config.ts`.
- **`VULN-04` (Low, CVSS 4.0 `2.3` — Duplikasi Header Keamanan Nginx)**: Menambahkan `proxy_hide_header X-Frame-Options`, `X-Content-Type-Options`, dan `Referrer-Policy` di `docker/nginx-unprivileged.conf`.

### Artefak & Dokumentasi KKS Final Project (`v1.0`)
- Menambahkan `security/attack-scenarios.md` (`ATK-01..03` MITRE ATT&CK), `security/pentest-scope-authorization.md`, `security/vulnerability-assessment.md` (CVSS v4.0 + 3 residual risk `RES-01..03`), `security/retest-and-control-effectiveness.md` (Sebelum vs Sesudah + matriks `Risiko -> Kontrol -> Bukti`), `security/security-policy.md` (8 pasal + roadmap `REM-01..05`), log mentah di `security/pentest/*-2027-01-02.txt`, serta memutakhirkan `docs/keterlacakan.md` (`v1.0` + 5 analisis titik lemah integrasi kriptografi), `security/backup-restore.md`, `security/firewall-rules.md`, dan `security/README.md`.

### Verifikasi
- `gitleaks detect` (`59` commits, `0` leaks), `npm audit --omit=dev` (`0` vulnerabilities), `backup-restore-test.sh` (`RTO 1s`, `5/5` tabel identik), `evaluate-logs.mjs --self-test` (`TP=4, FP=0, Precision=100%`), `smoke-test.mjs` (`9/9 PASS`), `npm run test:kripto` (`28/28`), `test:run` + `test:legacy` (**27/27 berkas, 209/209 tes lulus**), & `npm run build` (**60/60 halaman lulus**).

---

## [final-project/v1.0 — Fase 3] - 2027-01-02 — Kesiapan Deployment Produksi Bersih (`D1`: Vercel + Neon & `KEP-07` Opsi P1)

### Deployment & Pemisahan Profil Lingkungan (`Dev` vs `Prod`)
- **Bootstrap Database Produksi Bersih (`prisma/seed-prod.ts` & `npm run db:seed:prod`)**: Skrip *idempotent* & *fail-closed* tanpa kata sandi *hardcode* (wajib `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PASSWORD` >= 12 karakter via env). Secara default hanya membuat 1 akun Admin bootstrap + 4 master faskes awal, dengan flag opsional `SEED_UAT_ACCOUNTS=true` + `UAT_TEST_PASSWORD` untuk membuat 3 akun uji sintetis (`pasien_uji`, `nakes_uji` + kunci `Ed25519` terbungkus KEK, `staf_uji`) bagi penilaian dosen & uji SUS.
- **Konfigurasi Vercel (`vercel.json`, `package.json`, `next.config.ts`)**: Menambahkan `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build`), `vercel.json`, dan header `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`) otomatis saat `VERCEL=1`.
- **Hardening Demo Login & Panduan Live**: Menambahkan log SIEM `WARN` (`IDOR_BLOCKED`) pada `demoLoginByRoleServerAction` jika dipanggil saat mode demo nonaktif, memperbarui `.env.example`, dan menyusun panduan + templat bukti verifikasi live di `docs/evaluasi/deployment-v1.0.md`.

### Verifikasi
- `npx tsc --noEmit`: `0` error; `npm run lint`: `0` error/warning; `gitleaks dir` (`prisma/seed-prod.ts`, `vercel.json`, `docs/evaluasi`, `next.config.ts`): `0` kebocoran; uji *fail-closed* `npx tsx prisma/seed-prod.ts` tanpa env: menolak bersih; `npm run test:kripto`: **28/28**; `npm run test:run` + `test:legacy`: **209/209 tes lulus**; `npm run build`: **60/60 halaman lulus**.

---

## [final-project/v1.0 — Fase 2] - 2026-12-29 — Penguncian Dokumen Kebutuhan, Arsitektur, Atribusi, & OpenAPI `1.0.0`

### Dokumentasi Kontrak & Rilis
- **`docs/kebutuhan.md` (PAW F1)**: Mengunci 25 kebutuhan fungsional & non-fungsional bernomor (`K-01` s.d. `K-25`) lintas 4 peran, kriptografi, keamanan, API, dan kualitas web lengkap dengan prioritas (`Must`/`Should`), kriteria penerimaan terukur, dan metode verifikasi sebelum fase evaluasi dimulai.
- **`docs/arsitektur.md` (PAW F3)**: Mendokumentasikan topologi arsitektur final pasca-`R1.5 + Opsi 1` & Fase 1 (`app/`, 12 domain `features/`, `components/`, `lib/` 3-tier boundary, 60 handler API v1, CI/CD 4 job, topologi ganda Vercel+Neon `D1` & Docker non-root) beserta 6 kontrak antarmuka eksplisit Web <-> Kriptografi <-> KKS (`INT-01..06`).
- **`ATTRIBUTION.md` (Root — PAW F8 & Kriptografi F7)**: Menyusun atribusi lengkap karya orisinal (Michael Alexander Newton, NIM `105224017`), seluruh `dependencies` & `devDependencies` beserta lisensinya, alat keamanan/CI, layanan eksternal Open-Meteo & Google Font Montserrat, serta standar acuan regulasi/kriptografi/usability.
- **OpenAPI `1.0.0` & `docs/api/index.html`**: Menaikkan versi spesifikasi OpenAPI 3.1 pada `lib/api/openapi/meta.ts` & `docs/api/openapi.yaml` ke `1.0.0` dan meregenerasi `docs/api/index.html` via `@redocly/cli build-docs` (`357 KiB`, `0` error lint).

### Verifikasi
- `@redocly/cli lint docs/api/openapi.yaml`: `0` error; `docs/api/index.html`: regenerated (`357 KiB`); `npx tsc --noEmit`: `0` error; `npm run lint`: `0` error/warning; `gitleaks dir` pada berkas baru: `0` kebocoran; `npm run test:kripto`: **28/28**; `npm run test:run` + `test:legacy`: **209/209 tes lulus**; `npm run build`: **60/60 halaman lulus**.

---

## [final-project/v1.0 — Fase 1] - 2026-12-29 — CI/CD GitHub Actions, Docker Hardening, Evaluasi Kripto (`H1`), E2E HIS, & Kesiapan `D1` (Vercel)

### Penguatan DevSecOps, Evaluasi Kriptografi & Deployment
- **GitHub Actions CI (`.github/workflows/ci.yml`)**: Menambahkan pipeline 4 job (`quality-and-unit`, `integration-postgres` dengan service `postgres:17-alpine`, `build-and-openapi` Redocly + Next.js build, dan `security-scan` Gitleaks + `npm audit --omit=dev`) dengan izin minimal `contents: read` dan pembangkitan rahasia sementara dinamis (`openssl rand -hex 32`) tanpa string rahasia statis.
- **Docker Hardening (`Dockerfile` & `docker-compose.yml`)**: Mengganti `npm install` menjadi `npm ci --no-audit --no-fund` untuk determinisme *supply chain*, menaikkan tag image ke `jagamedis:v1.0`, serta menambahkan batas sumber daya (`mem_limit`, `cpus`, `pids_limit`) dan rotasi log JSON (`max-size: 10m`, `max-file: 3`) pada `gateway`, `app`, dan `db`.
- **Evaluasi Kriptografi Lanjutan (`npm run test:kripto`)**: Menambahkan `vitest.kripto.config.mts` (100% offline tanpa PostgreSQL) dan `tests/crypto-evaluation.test.ts` (**`CRIT-01..06`**: sapuan bit penuh pada 16-byte GCM tag + ciphertext + IV, sapuan bit penuh 64-byte signature `Ed25519` + mutasi kanonikal, uji anti-IV reuse 100 iterasi, isolasi HKDF 20 pasien, uji key wrapping, dan audit statis nol `Math.random()` / nol `===` pada HMAC).
- **Playwright E2E HIS & Kesiapan Deployment Vercel (`D1`)**: Menambahkan `e2e/his-core.spec.ts` (header keamanan, `/api/health`, `/api/v1/openapi.json`, penolakan `401`, alur pasien + in-dashboard 404, dan konsol admin/e-KYD) serta mendukung `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, dan `BETTER_AUTH_TRUSTED_ORIGINS` pada `lib/auth.ts` & `.env.example`.

### Verifikasi
- `npm run test:kripto`: **3/3 berkas (28/28 tes offline) lulus** (`250ms`); `npx tsc --noEmit`: `0` error; `npm run lint`: `0` error/warning; `gitleaks dir` (`.github`, `e2e`, `lib`, `tests/crypto-evaluation.test.ts`): `0` kebocoran; `docker compose config --quiet`: valid; `npm run test:run`: **6/6 berkas (48/48 tes)**; `npm run test:legacy`: **21/21 berkas (161/161 tes)** (total **27 berkas, 209/209 tes lulus**); `npm run build`: **60/60 halaman lulus**.

---

## [final-project/v1.0 — Fase 0] - 2026-12-29 — Pembersihan `C1` & Refactor SOLID `R1.5`
> Peta sebelum-sesudah & bukti verifikasi lengkap: [docs/perubahan/refactor-solid-v1.0.md](docs/perubahan/refactor-solid-v1.0.md)

### Pembersihan & Modularisasi SOLID
- **Pembersihan Aman (`C1`)**: Menghapus berkas tak terpakai (`notes/`, `docs/Latihan1.md`, `SPECIFICATION.md`, `docs/image.png`, `docs/PAW/image.png`, `docs/api/redoc.html`, `.DS_Store`) sembari mempertahankan seluruh artefak KKS/PAW/Kriptografi.
- **Refactor `lib/` & `features/*/actions.ts`**: Memecah `lib/db/mockData.ts` (`942 -> 35` LOC) ke `lib/types/*` & `prisma/fixtures/seed-*.ts`, `lib/api/openapi-spec.ts` (`658 -> 4` LOC) ke `lib/api/openapi/*`, `lib/crypto/{signature,aes}.ts` ke `pem.ts`, `canonical-payload.ts`, `ed25519.ts`, `key-wrapping.ts`, `aes-text.ts`, & `aes-binary.ts`, serta memindahkan 5 `lib/actions/{consent,audit,faskes,ticket,triage}.ts` ke `features/*/actions.ts`.
- **Refactor `components/` & 100% Domain-Driven Separation Halaman `app/`**: Memecah `RoleNav.tsx` (`nav-config.ts`), `PrintableMedicalResume.tsx` (`print/*`), `DoctorCalendarSchedule.tsx` (`calendar/*`), memindahkan `KartuCuaca` & `TombolKeluar` ke `components/shared/`, dan mengekstrak seluruh 25 halaman & komponen interaktif aktif di `app/(auth)/` & `app/(dashboard)/` (9 God Pages `> 500 LOC` + 16 halaman aktif lainnya pada domain `auth`, `tickets`, `referrals`, `medical-records/offline-sync`, `appointments`, `faskes`, & `admin`) menjadi thin route delegates + modul kohesif di `features/` (**0 berkas kode `> 500 LOC`**, **100% `features/` `<= 350 LOC`**, dan **0 impor tersisa ke `@/lib/db/mockData`** di kode produksi).
- **Indeks Direktori & Smoke Test**: Menambahkan `security/README.md`, `docs/evaluasi/README.md`, `docs/ciptaan/README.md`, serta `scripts/smoke-test.mjs` (`+x`).

### Verifikasi
- `npx tsc --noEmit`: `0` error; `npm run lint`: `0` error/warning; `gitleaks dir` seluruh direktori sumber: `0` kebocoran; `npm run test:run`: **6/6 berkas (48/48 tes) lulus**; `npm run test:legacy`: **20/20 berkas (155/155 tes) lulus** (total **203/203 tes**); `npm run build`: **60/60 halaman lulus**.

---

## [chore/dependencies] - 2026-12-28 — Pembaruan Keamanan & Pemeliharaan Dependensi
> Analisis lengkap setiap paket & bukti verifikasi terminal: [docs/perubahan/dependencies-2026-12-28.md](docs/perubahan/dependencies-2026-12-28.md)

### Paket Diperbarui
- **`next` (`16.4.6 -> 16.5.3`) & `eslint-config-next` (`16.4.6 -> 16.5.3`)**: Menutup *security advisory* tingkat High (`GHSA-4f2j-f7g9-g3gf` pada Server Action redirect) dan menyelaraskan konfigurasi lint Next.js 16.
- **`better-auth` (`1.7.30 -> 1.7.31`)**: Penguatan validasi *compact cookie cache* bertanda tangan server, perbaikan pencabutan sesi API key, dan peningkatan modulus default JWT `RS256`/`PS256` ke 3072-bit.
- **`vite` (`8.4.2 -> 8.4.4`)**: Pembaruan *patch* bundler `devDependencies` untuk Vitest.

### Paket Sengaja Ditahan (Triase PR Dependabot)
- **`react-dom@19.3.1` tunggal (PR #40)**: Ditolak karena `react` terkunci exact di `19.2.8` (mencegah *version mismatch / ERESOLVE*).
- **`typescript@7.1.2` (PR #36)**: Ditunda karena lompatan major `5.x -> 7.x` (`typescript-go`) berisiko bentrok dengan `eslint-config-next` & Prisma 7.

### Verifikasi
- `npm audit --omit=dev`: `found 0 vulnerabilities`; `npm run lint`: `0` error/warning; `npx tsc --noEmit`: `0` error; `npm run test:run`: **6/6 berkas (48/48 tes) lulus**; `npm run build` (`Next.js 16.5.3`): **60/60 halaman lulus**.

---

## [v0.3.8] - 2026-12-17 — Tugas 3 Terpadu (PAW `v0.3`, Kriptografi `Ed25519` `v0.3`, & KKS `sec-0.3`)

### Pembersihan UI Tak Terhubung & Modularisasi REST API v1 (`1 Metode HTTP = 1 Berkas`)
- **Pembersihan Halaman Praktikum Tak Terhubung**: Menghapus 4 halaman UI praktikum yang tidak terhubung dengan alur utama (`app/(auth)/masuk/`, `app/(auth)/daftar/`, `app/dasbor/{page,form-buat-item,form-hapus-item}.tsx`, `app/katalog/[id]/page.tsx`) sembari mempertahankan `app/dasbor/actions.ts` dan `lib/layanan/katalog-item.ts` agar uji & endpoint API tetap utuh; menyatukan seluruh redirect ke `/login` dan `/beranda`, serta menambahkan tautan `"Ikhtisar Sistem"` (`/beranda`) pada top bar `app/(dashboard)/layout.tsx`.
- **Modularisasi 36 Route Handler `/api/v1/*` (60 Metode HTTP)**: Memisahkan seluruh 60 handler metode HTTP ke berkas spesifik di `lib/api/handlers/{auth,faskes,appointments,medical-records,patients,access-grants,referrals,verifications,trouble-tickets,items,system}/` (masing-masing berpelindung `import "server-only"`), dengan `app/api/v1/**/route.ts` menjadi thin re-export. Menyinkronkan `/items` ke OpenAPI 3.1 (`lib/api/openapi-spec.ts` & `docs/api/openapi.yaml`).

### Kriptografi Tugas 3 (`Opsi K1`) — Tanda Tangan Digital `Ed25519` & Siklus Hidup Kunci
- **Primitif `Ed25519` & Key Wrapping (`lib/crypto/signature.ts`)**: Implementasi isomorfik W3C Web Crypto `Ed25519` (RFC 8032 / NIST FIPS 186-5), fingerprint `SHA-256` SPKI, pembungkusan kunci privat `HKDF-SHA256` + `AES-256-GCM` + `AAD` (`SIGNING_KEY_WRAP_SECRET`), serialisasi kanonikal deterministik RME & Rujukan, serta verifikasi ketat Fail-Closed.
- **Skema Database (`21` Model & `17` Enum)**: Menambahkan `model DoctorSigningKey` (`doctor_signing_keys`), `enum SigningKeyStatus`, 5 nilai baru `AuditAction` (`KEY_GENERATED`, `KEY_ROTATED`, `KEY_REVOKED`, `SIGNATURE_VERIFIED`, `SIGNATURE_INVALID`), dan 4 kolom tanda tangan pada `MedicalRecord` & `Referral` melalui migrasi `20261217140000_add_ed25519_doctor_signing_keys` + seeding kunci & tanda tangan di `prisma/seed.ts`.
- **Fitur, UI, Uji & Dokumen**: Menambahkan `features/keys/{key-policy,key-dto,signing-service,key-lifecycle-actions,verify-actions,DoctorKeyManagerClient}.ts(x)` (semua `<= 350` LOC), halaman terhubung `/nakes/kunci-digital` pada `RoleNav.tsx`, badge verifikasi tanda tangan pada RME & Rujukan (`SignatureVerificationBadge.tsx`), registri kunci publik e-KYD di `/admin/verifikasi-kyd`, `tests/public-key-crypto.test.ts` (8/8 lulus), `docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`, dan `ADR-25`/`ADR-26` di `KEPUTUSAN.md`.

### KKS Tugas 3 (`Opsi S1` — `sec-0.3`) & Laporan Keamanan PAW
- **TLS 1.2/1.3 + HSTS & Skrip Operasional**: Memperbarui `docker/nginx-unprivileged.conf` (port `8443 ssl`, TLS 1.2/1.3, HSTS, redirect `8080 -> 8443`, UTC JSON access log) dan `docker-compose.yml` (tetap non-root, `cap_drop: ALL`, `app`/`db` tanpa `ports:`), menambahkan `scripts/{generate-local-tls,backup-restore-test,collect-kks-tugas3-evidence}.sh`, dan memperbaiki cek VM `Running` pada `scripts/verify-hardening.sh`.
- **SIEM UTC Emitter, Deteksi & IR**: Menambahkan `lib/audit/siem-emitter.ts` (JSON UTC dengan redaksi rahasia), mesin evaluasi deteksi `security/detection/{rules.json,sample-events.jsonl,evaluate-logs.mjs,simulate-attacks.sh}` (`TP=4`, `FP: 2 -> 0`, `Precision=100%`), dokumen `security/{firewall-rules,data-classification,secrets,backup-restore,alerts-analysis,bcp,tabletop-report}.md`, 3 playbook `security/playbooks/PB-01..03.md`, `docs/KKS/Tugas3/LaporanTugas3_KKS.md`, serta perluasan lengkap `docs/keamanan.md` (PAW Tugas 3).

---

## [v0.3.7] - 2026-12-11 — Unifikasi Penuh Autentikasi ke Better Auth `1.7.30` (`feature/changingAuthFramework`)

### Konsolidasi Mesin Autentikasi Tunggal (*Single Source of Truth*)
- **Penyatuan Skema Prisma (`20` Model & `16` Enum)**: Menghapus 4 tabel duplikat sementara (`authUser`, `authSession`, `authAccount`, `authVerification`) dan menyatukan `User` (`users`), `Session` (`sessions`), `Account` (`accounts`), `Verification` (`verifications`), serta relasi `Faskes.pemilikId -> users.id` melalui migrasi `20261211100000_unify_better_auth` (termasuk migrasi otomatis kredensial Bcrypt existing ke `accounts`).
- **Optimasi Produksi `lib/auth.ts`**: Mengonfigurasi Better Auth `1.7.30` dengan custom `bcryptjs` (`$2b$10$`, <4 KB RAM/hash vs ~32 MB `scrypt` untuk mencegah OOM pada VM/Docker), TTL sesi klinis **4 jam (`14400` detik)** sesuai NIST SP 800-63B & ISO 27799, serta `input: false` pada `role`, `status`, dan `username`.
- **Eliminasi `sessionStore.ts` & Cookie Ganda**: Menghapus `lib/auth/sessionStore.ts` dan `resilio_session_token`, menggantikannya dengan `lib/auth/better-auth-session.ts` berbasis cookie tunggal bertanda tangan HMAC `better-auth.session_token` pada `proxy.ts`, `features/auth/{guard,session-actions,register-actions}.ts`, `lib/api/auth.ts`, `lib/api/services/session-service.ts`, `app/api/{,v1/}auth/session/route.ts`, dan `app/page.tsx`.
- **Sinkronisasi OpenAPI 3.1, 18 Suite Vitest, & Dokumentasi**: Memperbarui `lib/api/openapi-spec.ts` & `docs/api/openapi.yaml` (`35` `/api/v1/*` + `5` `/api/*` = `40` Route Handlers), memperbarui seluruh 18 berkas Vitest (`tests/helpers/better-auth-test-cookie.ts`, **139/139 lulus**), serta menyelaraskan `README.md`, `AGENTS.md`, `docs/PAW/*`, `docs/database.md`, `EVALUASI.md`, dan `AI_LOG.md`.

---

## [Modul 10] - 2026-12-11 — Autentikasi Better Auth 1.7.30 & Otorisasi Berlapis (PAW Modul 10)
> Dokumen teknis & bukti uji lengkap: [docs/praktikum/modul10.md](docs/praktikum/modul10.md)

### Autentikasi, Skema Database, & Otorisasi Berlapis
- **Better Auth `1.7.30` (Coexistence via `modelName`)**: Menambahkan `lib/auth.ts` (`prismaAdapter`, `emailAndPassword` 8–128 karakter, `role` default `"PENGGUNA"` dengan `input: false`, plugin `nextCookies()`) dan catch-all Route Handler `app/api/auth/[...all]/route.ts`, serta 4 model Prisma (`AuthUser`, `AuthSession`, `AuthAccount`, `AuthVerification`) + relasi opsional `Faskes.pemilikId` melalui migrasi `20261211084401_auth_dan_pemilik` (total **22 model & 16 enum**).
- **Alur Masuk, Daftar, & Promosi Admin**: Menambahkan Server Actions `app/(auth)/actions.ts` (`daftar`, `masuk` dengan pesan netral anti-enumerasi, `keluar`), halaman `/masuk` & `/daftar`, `components/TombolKeluar.tsx` di header situs, serta skrip CLI `prisma/jadikan-admin.ts`.
- **Matriks Akses, DAL, Proxy Optimistik, & API Terlindungi**: Menambahkan `lib/otorisasi.ts` (*deny-by-default* `IZIN`, `boleh`, `cakupanItem`), `lib/dal.ts` (`ambilSesi` + `sesiWajib`), pembaruan `proxy.ts` (`getSessionCookie` pada `/dasbor/:path*` & `/admin/pengguna/:path*`), `lib/layanan/item.ts`, `app/dasbor/*`, `app/api/v1/items/[id]/route.ts` (`401`/`400`/`404`/`204`), dan `app/api/v1/pengguna/route.ts` (`401`/`403`/`200` DTO minimal).
- **Pengujian Otomatis & Uji Regresi IDOR**: Menambahkan `tests/data-uji.ts`, `tests/api/akses-item.test.ts` (7 skenario), dan `tests/aksi/hapus-item.test.ts` (3 skenario) — **18/18 berkas Vitest (139/139 pengujian) lulus**, dengan uji regresi IDOR terverifikasi (`expected 204 to be 404`), `npx tsc --noEmit` (`0` error), dan `npm run lint` (`0` error/warning).

---

## [v0.3.6] - 2026-12-10 — Pemenuhan Penuh REST API v1 Phase B, Hardening Kriptografi (Tugas 1 & 2), Perbaikan PAW (Tugas 1 & 2) & Isolasi Client/Server
> Rincian berkas & verifikasi lengkap: [docs/perubahan/perombakan-api-kripto-paw-2026-12-10.md](docs/perubahan/perombakan-api-kripto-paw-2026-12-10.md)
> Panduan uji mandiri pengguna & Git Tag `v0.2`: [docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md](docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md)

### Restrukturisasi & Pemenuhan Penuh REST API v1 (`33` `/api/v1/*` + `4` `/api/*` = `37` Route Handlers)
- **Phase B Lengkap (`B-01` s.d. `B-10`)**: Menambahkan `/api/v1/auth/session` (`GET/POST/DELETE`, RFC 9457 + `429 Retry-After`), `/api/v1/faskes/[id]/doctors`, `/api/v1/patients/me` (`GET/PATCH`), `/api/v1/break-glass` (`POST`), `/api/v1/referrals` & `/api/v1/referrals/[id]`, `/api/v1/medical-records/[id]/attachments` & `/api/v1/attachments/[id]`, `/api/v1/sync/outbox`, `/api/v1/verifications/{kyc,kyc/[id],kyd,kyd/[id]}`, `/api/v1/audit-logs` (+ `integrityDigestSha256` tamper-evident untuk SIEM Admin), dan `/api/v1/openapi.json` (OpenAPI 3.1.0 otomatis, disinkronkan ke `docs/api/openapi.yaml`).
- **Immutability RME & Layanan API Bersama**: Menegakkan `405 Method Not Allowed` (`Allow: GET`) pada `PUT`/`DELETE /api/v1/medical-records/[id]`, memusatkan logika server ke `lib/api/services/{session,attachments,outbox-sync}-service.ts`, memodularisasi skema Zod v4 di `lib/validations/api/*`, dan menjaga rute lama `/api/{auth/session,attachments,sync/outbox}` sebagai alias kompatibilitas tipis.
- **Rujukan Digital 100% PostgreSQL (`18` Model & `16` Enum)**: Menambahkan model `Referral` (`referrals`), enum `ReferralUrgency` & `ReferralStatus`, migrasi `20261210070000_add_referrals_table`, `features/referrals/referral-actions.ts`, serta memigrasikan `/staf/rujukan` & `/nakes/rujukan` keluar dari `localStorage`.

### Tindak Lanjut Umpan Balik Dosen — Kriptografi Tugas 1 & Tugas 2
- **Validasi Heksadesimal Ketat (`lib/crypto/hex.ts`)**: Menerapkan validasi *Fail-Closed* (`^[0-9a-fA-F]+$`, panjang genap & panjang byte eksak) pada seluruh primitif AES/HMAC/HKDF guna menghilangkan koersi diam-diam `parseInt -> NaN -> 0x00`.
- **Verifikasi HMAC Web Crypto Konsisten (`lib/crypto/hmac.ts`)**: Seluruh verifikasi teks (`verifyHMAC`) maupun citra biner (`verifyHMACBytes`) menggunakan `crypto.subtle.verify("HMAC", ...)` (*constant-time*).
- **Pemisahan Kunci HKDF-SHA256 Tanpa Fallback Legacy**: Menghapus permanen cabang `legacy-aes` di `features/medical-records/crypto-service.ts`, menerapkan HKDF + AAD secara seragam pada SOAP & citra medis biner (termasuk seed `medicalImages`), serta memperluas `tests/crypto.test.ts` menjadi **11 skenario** (`11/11` lulus offline).

### Tindak Lanjut Umpan Balik Dosen — PAW Tugas 1 & Tugas 2 & Isolasi 3-Lapisan Modul
- **Aksesibilitas Formulir & Zero `<label>` Yatim (PAW Tugas 1)**: Menambahkan landmark `<main id="main-content">`, tautan `<label htmlFor>` -> `id`, `aria-invalid`, `aria-describedby`, `role="alert"` pada `app/(auth)/login/page.tsx` serta menuntaskan seluruh `<label>` yatim di halaman auth & dasbor.
- **Validasi Server Zod Perubahan Jadwal (PAW Tugas 2)**: Menambahkan `RescheduleAppointmentSchema`, `FutureOrTodayAppointmentDateSchema` (kalender nyata + larangan tanggal lampau WIB), & `AppointmentTimeSchema` (`07:00–21:00`) pada `features/appointments/reschedule-actions.ts` dan `PATCH /api/v1/appointments/[id]` (`tests/validations.test.ts` diperluas menjadi **19 skenario**).
- **Isolasi Client vs Server & Modularitas `<= 350` LOC**: Menegakkan `import "server-only"` pada modul server (`lib/db/prisma.ts`, `lib/auth/{sessionStore,rateLimit}.ts`, `lib/api/*`, `features/auth/guard.ts`, `features/*/queries.ts`), memisahkan `lib/client/session.ts`, `lib/auth/types.ts`, `prisma/fixtures/demo-users.ts`, `demoLoginByRoleServerAction`, menghapus direktori yatim `lib/validation/`, dan memastikan 42/42 berkas di `features/` $\le 350$ baris (maks. 341).

---

## [v0.3.5-kks] - 2026-12-02 — Penyelarasan Penuh Tugas 1 (`sec-0.1`), Hardening Riil VM/Container Tugas 2 (`sec-0.2`), & 36 Standar Acuan
> Rincian berkas & verifikasi lengkap: [docs/perubahan/kks-tugas1-tugas2-riil-2026-12-02.md](docs/perubahan/kks-tugas1-tugas2-riil-2026-12-02.md)

### Reorganisasi & Penyelarasan Tugas 1 KKS (`docs/KKS/Security/`)
- Memindahkan seluruh dokumen keamanan KKS (`docs/security/*`, `docs/keamanan.md`, `docs/THREAT_MODEL.md`) ke **`docs/KKS/Security/`** beserta indeks **`docs/KKS/README.md`** sejajar dengan `docs/PAW/` dan `docs/cryptography/`.
- Memperbarui `asset-inventory.md` (14 aset sesuai 17 tabel `prisma/schema.prisma`, penanda 8 aset kriptografi), `dfd.md` (4 *Trust Boundaries* `TB-1`..`TB-4`, 10 proses klien/server terpisah, 18 aliran `DF-01`..`DF-18`), `threat-model.md` (16 ancaman STRIDE spesifik ber-skor $L \times I$), dan `risk-register.md` (5 Risiko Prioritas bersih **`RSK-01` s.d. `RSK-05`** + sekunder `RSK-06`..`RSK-10`, mekanisme penurunan $L$/$I$, & pemetaan Tugas 2/3).

### Perbaikan Berbasis Pengujian Riil Tugas 2 KKS (`sec-0.2`) & Patching CVE
- **Uji Akses Nyata Seimbang & Bcrypt DB**: Merombak `tests/access-control.test.ts` menjadi **20 tes integrasi nyata (`10 Positif vs 10 Negatif`)** memanggil `proxy.ts`, `requireSession()`, `requireApiSession()`, & 9 Route Handlers API; merekam bukti hash `Bcrypt` (`$2b$10$`, 60 karakter) riil PostgreSQL 17 ke `security/access-tests.md`.
- **Hardening VM Ubuntu 22.04 LTS Nyata (`jagamedis-vm`)**: Menghapus skrip tiruan container `scripts/setup-docker-node.sh` dan menggantinya dengan VM Ubuntu 22.04 LTS nyata via **Lima (`scripts/setup-vm.sh` & `scripts/harden-os.sh`)** tanpa `skip-test` Lynis — menghasilkan `permitrootlogin no`, `passwordauthentication no`, UFW aktif, serta skor **Lynis 3.0.7 asli naik `58 -> 75`** (`security/lynis-{before,after}.txt`).
- **Hardening Container, Trivy 0 CVE, & SBOM CycloneDX 1.7**: Memperkeras `Dockerfile` (`node:24-alpine`, `apk upgrade`, `npm prune --omit=dev`, hapus CLI `npm`/`yarn`, `USER node`) & `docker-compose.yml` (3 container non-root `gateway` UID 101, `app` UID 1000, `db` UID 70; `cap_drop: ALL`; **port `app` & `db` tidak dipublikasikan**). Mem-patch `next@^16.4.5` & overrides (`cross-spawn`, `effect`, `sharp`) sehingga **Trivy v0.76.2 asli turun dari 642 kerentanan (13 CRITICAL) menjadi 0 kerentanan total**, disertai **SBOM CycloneDX 1.7 asli (`237` komponen)**.
- **Panduan Lintas OS (macOS & Windows) & Katalog 36 Standar**: Menambahkan `.gitattributes` (`*.sh text eol=lf`), memperbarui `scripts/verify-hardening.sh` (deteksi Lima/Multipass/Linux-WSL2, **5/5 pilar lulus**), menulis `docs/KKS/Tugas2/{LaporanTugas2_KKS,PANDUAN_UJI_DAN_DEMO}.md` & `docs/KKS/PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md`, serta memperluas katalog pusat `docs/standar/matriks_standar_acuan_v0.3.md` dari 30 menjadi **36 Standar Acuan**.

---

## [v0.3.5] - 2026-11-26 — Core REST API v1 (Opsi A) Berstandar RFC 9457 Problem Details
> Spesifikasi lengkap & backlog Phase B (Next Session): [docs/PAW/rest_api_v1.md](docs/PAW/rest_api_v1.md)

### Fondasi HTTP & Validasi (`lib/api/` & `lib/validations/api-v1.ts`)
- **RFC 9457 Problem Details (`lib/api/problem.ts`)**: Helper terpusat `problemResponse()` dengan header wajib `Content-Type: application/problem+json; charset=utf-8`, parser `parseJsonObject()` (`400`), `zodProblemResponse()` (`422` + `errors[]`), validasi ketat parameter path `[id]` pasca `await context.params` (`validatePathId()` $\rightarrow$ `400`), dan pemetaan error Prisma (`P2025` $\rightarrow$ `404`, `P2002`/`P2003` $\rightarrow$ `409`).
- **Otorisasi API Terpusat (`lib/api/auth.ts`)**: `requireApiSession()` memverifikasi cookie HTTP-Only `resilio_session_token` terhadap tabel PostgreSQL `sessions`, menegakkan RBAC/Anti-BOLA, dan mencatat pelanggaran ke `security_audit_logs` (`IDOR_BLOCKED`).

### 17 Route Handlers Domain Spesifik (`/api/v1/*`)
- **Faskes & Kill-Switch**: `GET/POST /api/v1/faskes`, `GET/PATCH/DELETE /api/v1/faskes/[id]` (`409` bila masih berelasi `RESTRICT`), `PATCH /api/v1/faskes/[id]/quarantine`.
- **Alur Kunjungan & Triase**: `GET/POST /api/v1/appointments`, `GET/PATCH/DELETE /api/v1/appointments/[id]`, `POST .../check-in`, `PUT .../triage` (idempoten 1:1 atomik), `POST .../assign-dpjp` (verifikasi PIN 6-digit + `ActiveEncounter`).
- **Rekam Medis Zero-Knowledge & Addendum**: `GET/POST /api/v1/medical-records` (verifikasi kriptografi AEAD+HMAC), `GET /api/v1/medical-records/[id]` (Anti-BOLA), `POST /api/v1/medical-records/[id]/addenda` (*immutable* Permenkes 24/2022).
- **Consent, Family Proxy & Trouble Tickets**: `GET/POST /api/v1/access-grants`, `POST /api/v1/access-grants/[id]/revoke`, `GET/POST /api/v1/patients/me/family-members`, `PATCH/DELETE /api/v1/patients/me/family-members/[id]`, `GET/POST /api/v1/trouble-tickets`, `GET/PATCH/DELETE /api/v1/trouble-tickets/[id]`.
- **Dokumentasi Next Session & QA**: Mendokumentasikan 10 grup endpoint Phase B (Next Session) di `docs/PAW/rest_api_v1.md` dan menambahkan 19 tes kontrak REST API v1 (`tests/v035-rest-api-v1.test.ts`), total **75/75 tes Vitest lulus (100%)**.

---

## [v0.3.4] - 2026-11-26 — Tahap A Auth Hardening, Rate Limiting, Anti-Enumeration & Poles UX Klinis
> Rincian file & stempel waktu lengkap: [docs/perubahan/v0.3.4-auth-hardening-ux-2026-11-26.md](docs/perubahan/v0.3.4-auth-hardening-ux-2026-11-26.md)

### Keamanan Autentikasi (`P-01`, `P-05`, `P-05b`)
- ***Sliding-Window Rate Limiting* (`lib/auth/rateLimit.ts`)**: Membatasi percobaan login gagal hingga 10 kali/menit per IP/identifier (`HTTP 429 Too Many Requests` + `Retry-After` pada `/api/auth/session` dan log SIEM `WARN` pada `loginServerAction`).
- **Anti-*Account Enumeration* (OWASP ASVS V2.2.2 / CWE-204)**: Menyeragamkan pesan error gagal login (`"Kredensial atau kata sandi tidak valid."`) dan menjalankan dummy `bcrypt.compare` saat akun tidak ditemukan.
- **Gating *Quick Demo* & Higiene Klien**: Membungkus tombol *Quick Demo* di `app/page.tsx` & `app/(auth)/login/page.tsx` dengan `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` (`lib/auth/demoConfig.ts`), menghapus fallback `loginUser()` mock pada landing page, dan menghapus 4 fallback klien `|| "DOC-01"`.

### UX Klinis, IndexedDB & Maintainability (`P-02`, `P-03`, `P-04`)
- **Navigasi Ringkas, Redirect Peran, Filter Prioritas DPJP & Poles UI Pasien/Nakes (*NISTIR 7804* & *WCAG AAA*)**: Mengarahkan login langsung ke dasbor peran (`/${targetRole}`) agar menu pertama `RoleNav` langsung aktif (`bg-red-50/80 text-red-800 border-l-4 border-red-600` + `aria-current="page"`), menampilkan lencana reaktif berkas luring IndexedDB di sidebar dokter, menambahkan filter & urutan otomatis **Skala Prioritas (`P1 MERAH`/`P2 KUNING`/`P3 HIJAU`)** di `/nakes/pasien-lookup`, merombak `/nakes/rujukan` menjadi antarmuka *master-detail* khusus pasien sedang ditangani, merapikan `/pasien/booking` & `/pasien/tiket-kendala`, serta menata `/pasien/profil` menjadi 3 tab lengkap dengan manajemen CRUD **Anggota Keluarga (*Family Proxy*)** 100% PostgreSQL anti-BOLA (`features/auth/family-actions.ts`).
- **Cache Luring IndexedDB Nyata**: Menambahkan `saveCachedPatients`/`getCachedPatients` di `lib/storage/indexedDb.ts` serta menghapus fallback `MOCK_PATIENTS`/`MOCK_ENCRYPTED_RECORDS` di `pasien-lookup` & `pasien/rekam-medis`.
- **Modularisasi `<350` Baris & Pengujian**: Memecah `ExamWorkspace`, `ExamTabs4To5`, `PatientDetailWorkspace`, `exam-actions`, dan `session-actions` ke modul ramping di bawah 350 baris serta menambahkan 4 skenario uji baru (`tests/v034-auth-hardening-ux.test.ts`), total **56/56 tes Vitest lulus (100%)**.

---

## [v0.3.3-fase4] - 2026-11-26 — Fase 4 Poles Milestone v0.3: Kepatuhan WCAG 2.1 AA, *Progressive Disclosure* & DevOps Hardening
> Rincian file & stempel waktu lengkap: [docs/perubahan/fase-4-ui-a11y-qa-2026-11-26.md](docs/perubahan/fase-4-ui-a11y-qa-2026-11-26.md)

### Kepatuhan Penuh WCAG 2.1 Level AA & Poles UX (`F4.2`)
- **Kontras, Reduced Motion & Isolasi Cetak A4 (`app/globals.css`)**: Menghapus konflik `@media (prefers-color-scheme: dark)` agar kartu putih selalu memenuhi rasio kontras $\ge 4.5:1$, menambahkan `@media (prefers-reduced-motion: reduce)`, serta mengisolasi cetak lembar resume medis melalui `createPortal` + `#jagamedis-print-portal`.
- **Komponen Modal & Floating Toast Aksesibel (`components/ui/{Modal,ToastBanner}.tsx`)**: Menghapus **100% sisa `window.alert()`/`window.confirm()`** di seluruh aplikasi (`admin/faskes`, `pasien/booking`, `pasien/consent`, `ExamWorkspace`) dan memigrasikan `LogoutModal` ke `<Modal>` (`role="dialog"`, `aria-modal`, `Escape`, fokus otomatis & pemulihan fokus).
- **Navigasi Keyboard, Mobile Header & Hydration Fix**: Memperbaiki *double sticky header* di layar mobile (`layout.tsx` `<header>` menjadi `lg:sticky`), menambahkan *skip-to-content* `#main-content`, memperbaiki aksesibilitas keyboard kartu kalender & input berkas `sr-only`, memindahkan pembacaan sesi `error.tsx` ke `useEffect` + menampilkan `error.digest`, serta menambahkan *unsaved changes guard* (`beforeunload`) dan indikator error per-tab di formulir SOAP 5-tab.
- ***Progressive Disclosure* Pasien**: Menyederhanakan tampilan kartu RME Pasien dengan bahasa awam yang menenangkan dan menaruh bukti teknis (`IV 96-bit`, `HMAC-SHA256`) di dalam accordion `<details>`.

### Penyelarasan DevOps & Quality Gates (`F4.3`)
- **Container Hardening**: Memperbarui `Dockerfile` ke `node:24-alpine` dengan `USER node`, salinan `features/` & `proxy.ts`, serta `HEALTHCHECK /api/health`; memindahkan kredensial `docker-compose.yml` ke `.env` + menambahkan `.env.example`.
- **Pengujian Otomatis**: Menambahkan 4 skenario uji *Quality Gates* Fase 4 (`tests/phase4-ui-a11y-devops.test.ts`), total **52/52 tes Vitest lulus (100%)**.

---

## [v0.3.2-fase3] - 2026-11-26 — Fase 3 Arsitektur Modular `features/`, Server Components, REST API, PWA/IndexedDB & Sinkronisasi Jadwal
> Rincian file & stempel waktu lengkap: [docs/perubahan/fase-3-architecture-pwa-2026-11-26.md](docs/perubahan/fase-3-architecture-pwa-2026-11-26.md)

### Modularisasi *Hybrid Feature-Modular* & Server Components (`F3.1` & `F3.2`)
- **Pemecahan *God Files***: Memecah `lib/actions/{clinical,auth,appointment,admin}.ts` serta halaman `beranda`, `nakes`, `pasien`, `nakes/periksa/[bookingId]`, dan `nakes/pasien-lookup/[patientId]` ke direktori `features/{auth,appointments,medical-records,dashboard,admin}/`. Seluruh berkas halaman utama kini tipis (11–21 baris).
- **Nol Duplikasi Util**: Menyatukan 7 salinan `safeRevalidate` menjadi `lib/utils/revalidate.ts` dan 2 salinan `parsePrescriptionDetail` menjadi `features/medical-records/prescription-parser.ts`.
- **Migrasi Read Awal ke Server Components**: `/beranda`, `/nakes`, dan `/pasien` kini membaca data awal langsung dari PostgreSQL di server melalui `queries.ts` dibungkus `<Suspense>` tanpa *waterfall* POST Server Action di `useEffect`.
- **Sinkronisasi Jadwal Harian & Mingguan**: Memperbarui `prisma/seed.ts` agar tanggal antrean demo relatif terhadap hari ini/besok, menggunakan formatter lokal WIB (`formatLocalIsoDate`), menyetel default kalender harian ke hari ini, menjadikan header pekan `/nakes/jadwal` dinamis (menghapus hardcode `12–18 Oktober 2026`), dan menambahkan tombol lompat ke pekan jadwal terdekat.

### 4 Endpoint REST Strategis & Aktivasi PWA/IndexedDB Nyata (`F3.3` & `F3.4`)
- **REST Endpoints (`app/api/`)**: Menambahkan `GET /api/health` (cek konektivitas DB), `POST /api/sync/outbox` (sinkronisasi offline ber-verifikasi AEAD+HMAC + Kill-Switch + idempotensi), dan `GET/POST /api/attachments` (penyimpanan & unduhan citra medis terenkripsi dengan Anti-BOLA `403`).
- **PWA Manifest, Service Worker & IndexedDB Nyata**: Menambahkan `public/manifest.json`, `public/icon.svg`, dan `components/shared/PwaRegistrar.tsx` di `app/layout.tsx`; menghubungkan `NetworkStatusBanner`, `/nakes/offline-sync`, dan mode offline `/nakes/periksa/[bookingId]` langsung ke **IndexedDB (`resilio_offline_db`)** + `POST /api/sync/outbox`.
- **Pengujian Otomatis**: Menambahkan 4 skenario uji *Quality Gates* Fase 3 (`tests/phase3-architecture-pwa.test.ts`), total **48/48 tes Vitest lulus (100%)**.

---

## [v0.3.1-fase2] - 2026-11-26 — Fase 2 End-to-End PostgreSQL: Eliminasi *Split-Brain* 4 Peran & Penegakan Kill-Switch
> Rincian file & stempel waktu lengkap: [docs/perubahan/fase-2-end-to-end-db-2026-11-26.md](docs/perubahan/fase-2-end-to-end-db-2026-11-26.md)

### Alur Pasien & Staf 100% PostgreSQL (`F2.1` & `F2.2`)
- **Booking & Auto-Consent Atomik**: `createAppointmentServerAction` kini membuat `Appointment` dan `AccessGrant` dalam satu `prisma.$transaction` serta mengembalikan `id` & `consentPin` asli DB ke UI tanpa timpaan `localStorage`.
- **Direktori Faskes, Consent, Tiket & Audit Log Murni DB**: Memigrasikan `/pasien/faskes`, `/pasien/faskes/[faskesId]`, `/pasien/consent`, `/pasien/tiket-kendala`, dan `/pasien/audit-log` ke PostgreSQL, menghapus grafik vital palsu & notifikasi fiktif di `/pasien`, serta menuntut berkas KTP/swafoto pada pengajuan e-KYC tanpa menimpa `patient.nik` sebelum disetujui Admin.
- **Admisi, Triase Atomik & CDS Vital Kritis**: Menambahkan `checkInAppointmentServerAction` & `createWalkInAppointmentServerAction`, membungkus `triageAssessment.upsert` + transisi `WAITING_DOCTOR` secara atomik, memasang *one-click handoff* (`?aptId=`), menambahkan auto-highlight peringatan tanda vital kritis di `/staf/triase`, menampilkan hasil triase asli di `/staf/assign-dpjp`, dan memisahkan tab rujukan masuk vs keluar di `/staf/rujukan`.

### Alur Dokter DPJP, Konsol Admin & Kill-Switch (`F2.3` & `F2.4`)
- **Ruang Periksa DB & Sticky Patient Banner (NISTIR 7804)**: Menambahkan `getAppointmentForExamServerAction` 100% PostgreSQL, memasang **Sticky Patient Banner** (Nama, MRN, Alergi, Level Triase) di seluruh 5 tab `/nakes/periksa/[bookingId]`, menyertakan payload Tab 2–5 ke enkripsi AEAD, menonaktifkan cetak resume sebelum dekripsi lolos, dan menjadikan kalender dokter dinamis (menghapus tanggal hardcode Oktober 2026).
- **Konsol Admin 100% PostgreSQL (`lib/actions/admin.ts`)**: Menambahkan 8 Server Actions ber-guard `requireSession(["admin"])` untuk ringkasan Admin, SIEM Monitor, e-KYD, Master Faskes, dan Incident Center; memastikan penolakan e-KYC/e-KYD menyimpan `AccountStatus.REJECTED` secara persisten.
- **Penegakan Kill-Switch Siber Server-Side**: Menolak tegas booking pasien maupun seluruh 5 aksi penulisan klinis (`submitPemeriksaanKlinis`, `saveEncryptedImage`, `addPrescription`, `addLabResult`, `addProcedure`) ketika faskes berstatus `QUARANTINED`.
- **Pengujian Otomatis**: Menambahkan 4 skenario uji integrasi end-to-end Fase 2 (`tests/phase2-end-to-end.test.ts`), total **44/44 tes Vitest lulus (100%)**.

---

## [v0.3.0-fase1] - 2026-11-26 — Fase 1 Hardening: Keamanan Server-Side, Sesi Persisten & Kriptografi AEAD Nyata
> Rincian file & stempel waktu lengkap: [docs/perubahan/fase-1-security-crypto-2026-11-26.md](docs/perubahan/fase-1-security-crypto-2026-11-26.md)

### Keamanan & Autentikasi Server-Side (`F1.1` & `F1.2`)
- **Sesi Persisten PostgreSQL (`sessions`)**: Menambahkan model `Session` (migrasi `20261126011004_add_persistent_sessions`) sehingga sesi HTTP-Only bertahan saat server restart dan langsung hangus saat logout.
- **Guard Terpusat & Next.js 16 Proxy**: Menambahkan `features/auth/guard.ts` (`requireSession(allowedRoles)`) dan `proxy.ts` (konvensi resmi Next.js 16 pengganti `middleware.ts`) untuk proteksi rute dashboard.
- **Penghapusan Vektor Eskalasi**: Menghapus pemulihan sesi berbasis cookie non-HttpOnly `resilio_user_role` di `lib/auth/auth.ts` (diganti `syncSessionFromServer()` via `GET /api/auth/session`) serta menghapus seluruh cabang perbandingan password plaintext & fallback `DEMO_USERS` (kini 100% `bcrypt.compare`).
- **Pertahanan Anti-BOLA/IDOR Menyeluruh**: Memasang `requireSession` di seluruh Server Actions (`auth`, `appointment`, `clinical`, `consent`, `faskes`, `ticket`, `triage`, `audit`), menghapus bypass `|| "DOC-01"` & `|| "P-101"`, menegakkan `validUntil > now`, masking NIK di server, menyembunyikan PII/`encryptionKeyHex` saat akses ditolak, serta mewajibkan PIN 6-digit pada penugasan DPJP (`assignDpjpServerAction`).

### Kriptografi Nyata & HTTP Security Headers (`F1.3` & `F1.4`)
- **Layanan Kriptografi RME Terpusat (`features/medical-records/crypto-service.ts`)**: Menerapkan HKDF Key Separation (RFC 5869) + AES-256-GCM (IV acak 96-bit CSPRNG) + AAD terikat (`PATIENT:{id}|RECORD:{id}|V:{v}`) + Encrypt-then-MAC HMAC-SHA256.
- **Anti-Timing Attack & Key Separation Biner**: Mengganti komparasi string `===` pada `lib/crypto/hmac.ts` menjadi *constant-time* `crypto.subtle.verify("HMAC", ...)` (mitigasi CWE-208) dan memisahkan sub-kunci HKDF pada `encryptBinaryAttachment` / `decryptBinaryAttachment`.
- **Fail-Closed Murni & Immutable Addendum**: Menghapus seluruh enkripsi palsu Base64/Hex, static IV/HMAC, hardcoded fallback keys, serta fallback data klinis fiktif (`120/80`, `Amlodipine`). Kegagalan HMAC/dekripsi langsung memblokir tampilan, memunculkan alert, dan mencatat `HMAC_MISMATCH` ke SIEM. Penambahan resep/prosedur kini membuat versi Addendum baru.
- **HTTP Security Headers (`next.config.ts`)**: Menambahkan `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `Permissions-Policy`.
- **Pengujian Otomatis**: Menambahkan 7 skenario uji *Quality Gates* Fase 1 (`tests/phase1-security-crypto.test.ts`), total **40/40 tes Vitest lulus (100%)**.

---

## [v0.2.1] - 2026-11-08 — Integrasi Penuh Standar RME Permenkes RI No. 24/2022, Recharts, & Citra Biner
### Pembaruan Skema Basis Data & Kriptografi
- **Migrasi Non-Destruktif `enhance_ehr_permenkes24`**:
  - Penambahan kolom `vitalSignsTrend` (Json) dan `claimStatus` pada tabel `medical_records`.
  - Penambahan kolom `fileSizeBytes` dan `binaryHmac` pada tabel `medical_images`.
- **Ekstensi Kriptografi Citra Medis Biner (`lib/crypto/aes.ts` & `hmac.ts`)**:
  - Implementasi fungsi `encryptBinaryAttachment` dan `decryptBinaryAttachment` untuk mengenkripsi biner citra medis (Rontgen, USG, EKG) dengan `AES-256-GCM` dan membubuhkan tanda tangan digital integritas `HMAC-SHA256` di sisi peramban klien.
  - Penambahan unit test Vitest ke-8 untuk enkripsi citra biner di `tests/crypto.test.ts` (lulus 100%).
- **Lapisan Penyimpanan Offline PWA (`lib/storage/indexedDb.ts` & `public/sw.js`)**:
  - Implementasi wrapper `resilio_offline_db` dengan 3 Object Stores: `cached_active_patients`, `offline_clinical_outbox`, dan `offline_media_blobs`.
  - Pendaftaran Service Worker PWA dengan dukungan event `sync-medical-records` pada Background Sync API.

### Pembaruan Antarmuka & Logika Server
- **Formulir Terpadu 5-Tab Pemeriksaan Dokter (`/nakes/periksa/[bookingId]`)**:
  - **Tab 1: Administratif & Alergi**: Menampilkan ringkasan nomor rekam medis, penjamin BPJS/SEP, dan profil alergi kritis.
  - **Tab 2: Anamnesis & Fisik**: Pengkajian keluhan utama, skor GCS (Eye, Verbal, Motorik), dan tanda vital otomatis dari loket triase.
  - **Tab 3: Diagnosis & Citra Medis**: Autocomplete kode ICD-10 WHO dan uploader file citra medis terenkripsi biner.
  - **Tab 4: Penatalaksanaan & Resep**: e-Prescription dengan deteksi otomatis kontraindikasi alergi secara real-time dan prosedur ICD-9-CM.
  - **Tab 5: CPPT & Pengesahan**: Ringkasan SOAP, disposisi resume medis, dan kotak centang keabsahan medikolegal.
- **Implementasi Otomatisasi Hardened Node OS & Verifikasi Rubrik KKS (sec-0.2)**:
  - Menyediakan node virtual Ubuntu 22.04 LTS `resilio-node` dengan pengerasan OpenSSH Server (`PermitRootLogin no`, `PasswordAuthentication no`), firewall UFW, parameter sysctl, dan audit Lynis.
  - Skrip pengujian otomatis `scripts/verify-hardening.sh` memverifikasi seluruh butir rubrik penilaian KKS (SSH daemon `sshd -T`, Docker non-root `USER node`, `cap_drop: ALL`, port database terisolasi, dan berkas bukti di `security/`).
- **Pengalihan Otomatis Pasca-Login ke Beranda Terpadu (`/beranda`)**:
  - Memperbarui alur login pengguna (`app/(auth)/login/page.tsx` dan demo login di `app/page.tsx`) sehingga seluruh pengguna terverifikasi langsung diarahkan ke **Beranda Terpadu** (`/beranda`) yang memuat ringkasan eksekutif dan status kedaulatan data.
- **Penyempurnaan Tampilan Detail Penggunaan Resep Obat Pasien**:
  - Menambahkan pengurai cerdas `parsePrescriptionDetail` pada portal rekam medis pasien (`/pasien/rekam-medis` & `/pasien/rekam-medis/[recordId]`).
  - Setiap resep obat kini menyajikan detail penggunaan terstruktur: Nama Obat & Sediaan, Dosis, Aturan Minum (Signa), Waktu Minum (sebelum/sesudah makan), Tujuan Terapi Medis, dan Catatan Peringatan Khusus.
- **Restrukturisasi Format Cetak Rekam Medis Administratif Kontinu (`PrintableMedicalResume`)**:
  - Mengubah layout modal cetak dari bentuk kotak-kotak terpisah menjadi **Dokumen Administratif Kontinu Standar Rumah Sakit** (Permenkes RI No. 24/2022).
  - Menyajikan Kop Surat RS Resmi, Nomor Berkas & Lokasi Penyimpanan RME, Tabel Data Administratif Pasien Lengkap, Dokumentasi Klinis SOAP, Tabel Resep Obat, Rincian Biaya Billing, dan Blok Pengesahan DPJP/Perawat.
  - Menambahkan tombol **"✕ Tutup Dokumen"** yang jelas dan mencolok di bagian atas dan bawah view cetak.
- **Penyelesaian Bug Perhitungan Statistik & Penampilan Dokumen Rekam Medis**:
  - Memperbaiki ketidaksesuaian jumlah statistik pada `getDoctorPatientListServerAction`: metrik *Jumlah Pasien*, *Dalam Antrean*, *Menunggu TTD*, dan *Sudah TTD* kini dikalkulasi secara presisi per-pasien dan selaras 100% dengan filter tab daftar pasien.
  - Memperbaiki bug dokumen kosong (*empty medical records*) pada `getPatientDetailForDoctorServerAction`: daftar berkas RME kini selalu dikirimkan dan diizinkan secara sah bagi dokter DPJP penanggung jawab yang menangani pasien (`activeAppointment` & `activeGrant`), sehingga seluruh berkas SOAP dan citra radiologi/lab langsung tampil utuh.
- **Tampilan Daftar Pasien Berbentuk Tabel Bersih Tanpa Pemisah Kolom (`/nakes/pasien-lookup`)**:
  - Mengubah daftar pasien menjadi elemen `<table>` enterprise yang rapi: baris dipisahkan garis horizontal tipis (`divide-y divide-slate-100`) tanpa pemisah kolom vertikal yang kaku.
  - Interaksi baris kursor penuh (`hover:bg-slate-50/90 cursor-pointer`) untuk membuka detail rekam medis pasien secara instan.
- **Halaman Beranda Terpadu untuk Seluruh Pengguna (`/beranda`)**:
  - Membangun halaman ringkasan informasi terpadu yang dapat diakses oleh seluruh 4 peran (`pasien`, `nakes`, `staf`, `admin`).
  - Menampilkan ringkasan spesifik peran: metrik kedaulatan kriptografi klien W3C Web Crypto, antrean hari ini, RME terkini, janji temu poliklinik, kepatuhan Permenkes 24/2022, dan kesiapan SATUSEHAT.
  - Menambahkan tautan *"Beranda Terpadu"* pada menu navigasi utama sidebar `RoleNav.tsx`.
- **Fitur Jadwal Praktik Dokter Berbasis Kalender Mingguan (`/nakes/jadwal`)**:
  - Memisahkan jadwal dokter menjadi fitur mandiri dengan rute `/nakes/jadwal` dan tautan sidebar *Jadwal Praktik Mingguan*.
  - Menampilkan visualisasi kalender mingguan (Senin s.d. Minggu) dengan slot jam mulai-selesai presisi (`08:30 - 09:15`, `09:30 - 10:15`, `10:30 - 11:30`, `13:30 - 14:15 WIB`).
  - Menyertakan filter faskes praktik (karena dokter dapat berpraktik di berbagai rumah sakit: RSUP Dr. Sardjito, RS Harapan Sehat) dan indikator warna skala prioritas triase.
- **Penyempurnaan Fitur Surat Rujukan Dokter Lintas Rumah Sakit (`/nakes/periksa/[bookingId]`)**:
  - Mengintegrasikan pemilih Faskes Rujukan Tujuan resmi (`FAS-01` RSUP Dr. Sardjito, `FAS-02` RS Harapan Sehat, `FAS-03` Klinik Pratama, `FAS-04` Puskesmas).
  - Mengintegrasikan pemilih Dokter Spesialis Konsulen yang berpraktik di rumah sakit terkait, tingkat urgensi rujukan (Rutin / Mendesak 24 Jam / Transfer Ambulans Darurat), dan otomatis tercetak pada dokumen resmi resume medis.
- **Integrasi Penuh Basis Data PostgreSQL & Seeder Komprehensif**:
  - Menghidupkan dan menyinkronkan data riil seluruh pasien (`P-101` Budi Santoso, `P-102` Siti Rahmawati, `P-103` Ahmad Dahlan, `P-104` Dewi Lestari) ke PostgreSQL dengan tabel relasional `patients`, `appointments`, `triage_assessments`, `medical_records`, dan `medical_images`.
  - Setiap data kunjungan memiliki slot jam mulai-selesai presisi, hasil pengukuran tanda vital lengkap, serta skala prioritas triase terkalibrasi.
- **Penyempurnaan List Pasien Bersih & Indikator Kursor Menyeluruh (`/nakes/pasien-lookup`)**:
  - Mengubah tampilan list terpisah menjadi satu kontainer bersih dengan pembatas garis tipis (`divide-y divide-slate-100`).
  - Indikator kursor aktif ke seluruh permukaan baris (`hover:bg-slate-50/90 cursor-pointer transition-colors`) tanpa bentuk pembatas luar terputus-putus.
- **Skala Prioritas Triase yang Diperkuat dengan Warna Tegas**:
  - **P1 • MERAH (Gawat Darurat / Resusitasi)**: Badge merah solid (`bg-red-600 text-white`) dengan indikator pulsing dot.
  - **P2 • KUNING (Mendesak / Gejala Akut)**: Badge kuning-oranye solid (`bg-amber-500 text-white`).
  - **P3 • HIJAU (Non-Urgent / Rawat Jalan Rutin)**: Badge hijau solid (`bg-emerald-600 text-white`).
  - Ditampilkan secara konsisten pada daftar pasien, kartu rekam medis, dan kalender jadwal.
- **Fitur Input Resep Obat Elektronik Otomatis Masuk RME (`addPrescriptionToMedicalRecordServerAction`)**:
  - Modal input resep digital bagi dokter (nama obat, sediaan, aturan pakai signa, durasi) dengan pengecekan kontraindikasi alergi instan dan mutasi langsung ke PostgreSQL.
- **Fitur Input Hasil Uji Laboratorium Otomatis Masuk RME (`addLabResultToMedicalRecordServerAction`)**:
  - Modal input pemeriksaan LAB (Darah Lengkap, Glukosa Darah, HbA1c, Enzim Jantung Troponin, Kolesterol, Urin Rutin) lengkap dengan nilai rujukan dan catatan analis yang tersimpan ke `medical_images` (tipe `LAB`) dan `medical_records`.
- **Fitur Input Tindakan Medis ICD-9-CM Dokter & Staf (`addProcedureToMedicalRecordServerAction`)**:
  - Form pencatatan prosedur medis terstandarisasi (89.52 EKG, 99.21 Terapi IV, 93.57 Hecting, 88.76 USG) dengan pemilihan wewenang pelaksana (Dokter DPJP / Staf Perawat) yang langsung terintegrasi ke rekam medis pasien.
- **Fitur Jadwal Dokter Berbasis Kalender Visual (`DoctorCalendarSchedule`)**:
  - Komponen kalender garis waktu visual (Timeline 08:00 - 17:00 WIB) dan mode Grid kartu blok waktu yang menampilkan jam mulai dan jam selesai pelayanan secara eksplisit.
  - Memvisualisasikan durasi janji temu pasien, identitas No. RM, poli tujuan, dan kode warna skala prioritas kegawatan.
- **Transformasi Fitur Dokter: Daftar Pasien, Metrik Dokumen & Riwayat RME Terpadu**:
  - Mengubah antarmuka pencarian pasien dokter (`/nakes/pasien-lookup`) menjadi **Daftar Pasien & Status Rekam Medis** terpadu.
  - Menyajikan **4 Kartu Metrik Ringkasan**:
    1. **Jumlah Pasien**: Total pasien terdaftar dalam basis data faskes.
    2. **Jumlah Antrean**: Jumlah pasien aktif dalam antrean poliklinik hari ini.
    3. **Belum Ditandatangani**: Jumlah kunjungan/dokumen draft yang menunggu verifikasi & pengesahan DPJP.
    4. **Sudah Ditandatangani**: Jumlah berkas rekam medis yang telah disahkan secara digital dengan stempel waktu dan tanda tangan sah.
  - Menampilkan seluruh pasien dalam bentuk **List View** interaktif dan bersih (*Clean UI*, tanpa emoji), lengkap dengan filter pencarian instan dan tab status dokumen (`Semua`, `Menunggu TTD`, `Sudah TTD`, `Dalam Antrean`).
  - **Navigasi Interaktif per Item**: Setiap baris pasien pada list dapat diklik langsung untuk menuju ke halaman detail rekam medis pasien (`/nakes/pasien-lookup/[patientId]`).
  - **Halaman Detail Rekam Medis Pasien untuk Dokter (`/nakes/pasien-lookup/[patientId]`)**:
    - Menampilkan ringkasan identitas pasien (NIK, MRN, Usia, Gender, Gol. Darah, Kontak Darurat, dan Peringatan Alergi Kritis).
    - Validasi hak akses Zero-Trust / BOLA dengan dukungan aktivasi protokol darurat Break-Glass IGD.
    - Riwayat berkas rekam medis kunjungan pasien lengkap dengan fitur dekripsi SOAP, tanda vital triase perawat, diagnosis ICD-10, resep obat farmasi, citra medis penunjang, dan tombol cetak resume medis resmi rumah sakit (`PrintableMedicalResume`).
- **Pembersihan Visual Simbol & Emoji Berwarna (Enterprise Clean UI)**:
  - Menghapus seluruh emotikon/simbol berwarna (`💊`, `🔍`, `📅`, `🏥`, `⚠️`, `🖨️`, `🔒`) pada antarmuka rekam medis pasien (`/pasien/rekam-medis`, `/pasien/rekam-medis/[recordId]`), stasiun dokter (`/nakes/periksa/[bookingId]`), stasiun perawat (`/staf/triase`), dan berkas resume medis (`PrintableMedicalResume.tsx`).
  - Menggantikan dengan badge monokrom rapi seperti pill `Rx` untuk resep farmasi, label teks formal, dan status integritas kriptografi yang elegan.
- **Konektivitas Basis Data Riil Pencarian NIK Dokter (`lookupPatientByNikServerAction`)**:
  - Menghubungkan fitur pencarian pasien dokter (`/nakes/pasien-lookup`) langsung ke PostgreSQL `prisma.patient` melalui Server Action.
  - Mengintegrasikan gatekeeper BOLA/IDOR otomatis: jika dokter tidak memiliki consent aktif dari pasien, akses RME ditolak dan insiden `IDOR_BLOCKED` langsung dicatat ke `security_audit_logs`.
  - Mengimplementasikan eksekusi Break-Glass darurat (`executeBreakGlassServerAction`) yang menerbitkan izin darurat 12 jam langsung di PostgreSQL dan mencatat insiden audit bertingkat `CRITICAL`.
- **Perbaikan & Penyempurnaan Dekripsi Rekam Medis Pasien (`smartDecryptPayload`)**:
  - Menyediakan fungsi `smartDecryptPayload` yang menangani dekripsi AES-256-GCM native, hex string JSON, Base64, maupun plain payload secara transparan.
  - Memastikan pasien dapat membuka dan melihat detail rekam medis pribadinya tanpa terhalang galat format, sembari tetap mempertahankan pembuktian *Fail-Closed* pada pengujian manipulasi (*Tamper Test*).
- **Fitur Cetak Rekam Medis Standar Rumah Sakit (`PrintableMedicalResume`)**:
  - Pembuatan komponen resmi cetak `components/clinical/PrintableMedicalResume.tsx` dengan dukungan `@media print` untuk menghasilkan lembar resume pelayanan rapi bebas dari navbar dan sidebar.
  - Fitur cetak dapat diakses langsung oleh **Dokter** (`/nakes/periksa/[bookingId]`), **Staf Perawat** (`/staf/triase`), dan **Pasien** (`/pasien/rekam-medis/[recordId]`).
- **Kelengkapan Fitur Pemeriksaan Dokter DPJP (`/nakes/periksa/[bookingId]`)**:
  - Rekam medis triase (tanda vital lengkap, kategori triase, catatan perawat triase).
  - Anamnesis lengkap (keluhan utama, skor GCS Eye/Verbal/Motorik).
  - Tindakan medis berkode ICD-9-CM.
  - Foto dan citra medis penunjang (Rontgen, USG, EKG, Lab) dengan enkripsi biner AES-GCM dan digest HMAC.
  - Resep digital & farmasi (aturan minum, status verifikasi apoteker, dan deteksi alergi).
  - Persetujuan medis (Informed Consent medikolegal).
  - Surat keterangan dokter (Surat Keterangan Istirahat/Sakit, Surat Rujukan Faskes Lanjutan, dan Jadwal Kontrol Ulang).
  - Rincian biaya pelayanan (Billing: Konsultasi, Tindakan, Farmasi, dan Status Klaim BPJS).
  - Riwayat perubahan rekam medis (*Addendum Audit Trail & Versioning*: Versi 1 $\rightarrow$ Versi 2 berstempel waktu dan alasan klinis).
- **Penyempurnaan Tampilan Rekam Medis Pasien (`/pasien/rekam-medis` & `/pasien/rekam-medis/[recordId]`)**:
  - Penambahan kartu atribusi resmi tenaga kesehatan yang jelas:
    - **Dokter yang Mendiagnosis (DPJP)**: Nama lengkap, gelar spesialisasi, nomor STR & SIP resmi, serta faskes tempat praktik.
    - **Staf Nakes Pelaksana Tindakan (Perawat Triase)**: Nama perawat, NIP, jabatan, dan deskripsi tindakan fisik awal yang dilakukan.
  - Tampilan detail yang ramah pasien: kartu anamnesis keluhan, kartu diagnosis ICD-10 dengan penjelasan nama penyakit, kotak 4 parameter tanda vital, resep obat digital e-Prescription berbentuk kartu obat individual, petunjuk dokter, serta galeri citra radiologi penunjang.
  - Integrasi Server Action `getMedicalRecordsServerAction` dan `getSingleMedicalRecordServerAction` langsung ke PostgreSQL.
- **Grafik Tren Tanda Vital Recharts pada Dasbor Pasien (`/pasien`)**:
  - Pembuatan komponen `components/clinical/VitalSignsTrendChart.tsx` berbasis `recharts` untuk visualisasi dinamis tekanan darah sistolik, diastolik, dan detak jantung.
  - Integrasi Server Action `getMedicalRecordsServerAction` untuk membaca histori tanda vital riil dari PostgreSQL.

---

## [v0.2] - 2026-10-17 — Milestone 2 (Transformasi Modular 4 Peran, Zero-Trust & Ketahanan Offline-First)

### Pengembangan Aplikasi Web (PAW)
- **Penyelesaian Berkas Bukti Tugas 2 Tiga Mata Kuliah Terintegrasi (PAW, Kriptografi, KKS)**:
  - **Tugas 2 Kriptografi (Tag `v0.2`, Sub-CPMK 3)**:
    - Pembangunan laporan resmi `docs/Tugas2/Kriptografi/LaporanTugas2_Kripto.md` (Spesifikasi parameter AES-256-GCM, IV CSPRNG 96-bit, AAD context binding, HMAC-SHA256, panduan demonstrasi 3 menit).
    - Penyempurnaan `lib/crypto/aes.ts` dengan parameter AAD eksplisit dan pembuktian 5 skenario uji unit otomatis di `tests/crypto.test.ts` (100% lulus).
  - **Tugas 2 Keamanan Komputasi dan Siber (KKS, Penanda `sec-0.2`, Sub-CPMK 3)**:
    - Pembangunan berkas bukti pengerasan: `docs/Tugas2/KKS/LaporanTugas2_KKS.md`, `security/access-tests.md` (Matriks RBAC 4 peran & 8 skenario uji akses seimbang), `security/lynis-before.txt` (skor 58) & `security/lynis-after.txt` (skor 74), `security/image-scan-before.txt` (2 critical) & `security/image-scan-after.txt` (0 critical), serta SBOM CycloneDX `security/sbom.cdx.json`.
    - Integrasi pustaka `bcryptjs` (salt rounds 10) di `lib/actions/auth.ts` untuk slow hashing password di PostgreSQL, penyediaan `Dockerfile` non-root (`USER node`), dan `docker-compose.yml` dengan port database terisolasi.
    - Penambahan automated test suite matriks akses kontrol di `tests/access-control.test.ts` (8 tes lolos).
- **Penyempurnaan Halaman Notifikasi Akses Medis (Transformasi Audit Log ke Tampilan Pesan Transparansi)**:
  - Mengubah antarmuka `/pasien/audit-log` dari tabel log teknis yang kaku menjadi **Kotak Masuk Pesan Pemberitahuan Medis (*Notification Inbox & Message Viewer*)** yang mudah dipahami oleh pasien awam.
  - Setiap kali dokter membuka rekam medis, perawat menyelesaikan triase, izin akses diberikan, atau ada ancaman akses ilegal diblokir, sistem menampilkan surat pemberitahuan:
    - **Siapa yang melakukan** (Nama dokter/perawat, jabatan, faskes).
    - **Apa yang terjadi** (Uraian bahasa manusia yang ramah, bukan kode teknis SIEM).
    - **Target berkas** dan timestamp kejadian.
    - **Pilihan aksi**: Tombol pintas untuk langsung mencabut hak akses faskes bersangkutan (*1-Click Revoke*).
  - Pembangunan Server Action `getPatientAuditLogsServerAction` dan `createAuditLogServerAction` (`lib/actions/audit.ts`) untuk mengambil notifikasi langsung dari tabel `security_audit_logs` di PostgreSQL.
- **Dokumentasi Pengujian Lengkap & Bukti Milestone 2**:
  - Pembangunan berkas resmi laporan penugasan di `docs/Tugas2/PAW/LaporanTugas2.md` dan `docs/pengujian-milestone2.md` yang memuat deskripsi produk, perkembangan v0.1 ke v0.2, pemodelan database CDM/LDM Mermaid, bukti implementasi CRUD 2 entitas berelasi, 3 bukti penolakan validasi server Zod v4, tabel 10 skenario pengujian (100% lulus), pembuktian persistensi PostgreSQL, panduan 5 tangkapan layar, dan petunjuk instalasi lokal.
  - Penyempurnaan tombol aksi CRUD penuh pada antarmuka web:
    - Entitas `Appointment`: Pasien dapat melakukan *Reschedule* (UPDATE tanggal & jam) dan *Cancel* (DELETE tiket antrean) di `/pasien/booking`.
    - Entitas `AccessGrant`: Pasien dapat memperpanjang masa berlaku (+48 Jam UPDATE) dan menghapus permanen (DELETE rekaman izin) di `/pasien/consent`.
- **Penyempurnaan Dokumentasi Sistem (`README.md`)**:
  - Penambahan tabel rincian **Teknologi yang Digunakan (Tech Stack)** yang memetakan lapisan *Frontend*, *Runtime*, *Styling*, *Typography*, *Server Actions*, *PostgreSQL & Prisma ORM*, *Zod Schema Engine*, *W3C Web Crypto*, *PWA Service Worker*, *Vitest*, dan *ESLint*.
- **Penyempurnaan Alur Onboarding Cepat, Fitur Edit Data Diri & Restricted Mode Guard**:
  - **Perbaikan Bug Umur Dinamis**: menghapus nilai umur statis `age: 30`, kini umur dihitung secara dinamis dan presisi berdasarkan kolom `birthDate` dari database fisik (`calculateAge()`). Akun baru yang belum melengkapi tanggal lahir menampilkan status `"Belum diisi"`.
  - **Pembersihan Kebocoran Data Mock Lintas Akun**: seluruh halaman dasbor (`/pasien`, `/pasien/booking`, `/pasien/consent`, `/pasien/tiket-kendala`, `/nakes`, dan `/staf`) kini mengambil data antrean, izin akses, dan pengaduan murni dari basis data PostgreSQL via Server Actions, sehingga akun baru tidak lagi menampilkan riwayat milik akun lain.
  - **Standarisasi Ukuran Tulisan & Tipografi Enterprise**: merapikan ukuran font di seluruh kartu dan halaman dasbor, mengganti micro-font tidak terbaca (`text-[9px]`, `text-[10px]`, `text-[11px]`) dengan ukuran terstandar WCAG (`text-xs` 12px dan `text-sm` 14px) yang nyaman dibaca.
  - Pendaftaran Cepat Pasien Baru (`/register/pasien`): formulir awal disederhanakan hanya memerlukan Username unik, Nama Lengkap, Email, dan Kata Sandi (`RegisterPasienCepatSchema`).
  - Login Langsung Tanpa Tertahan (`loginServerAction`): akun baru berstatus `PENDING` langsung diizinkan login ke dasbor masing-masing.
  - Perbaikan Bug *Retrieve Data*: menghapus seluruh fallback statis (NIK Budi Santoso dan ID dokter demo `DOC-01`), pengambilan profil kini secara ketat membaca data unik pengguna aktif via `getPatientProfileServerAction(session.id)`.
  - Pembangunan Halaman Kelola Profil & e-KYC (`app/(dashboard)/pasien/profil/page.tsx`):
    - Bagian 1: Data Mandiri (Nomor HP, Golongan Darah, Riwayat Alergi, Kontak Darurat) dapat diubah kapan saja secara langsung ke database via `updatePatientProfileServerAction`.
    - Bagian 2: Data Sensitif (NIK 16 digit, Nama KTP, Tgl Lahir, Unggah KTP + Selfie ber-watermark) diajukan ke Admin Kemenkes via `submitKycVerificationServerAction`.
  - Mode Akses Terbatas (*Restricted Mode Guard*): jika akun belum berstatus `VERIFIED`, fitur booking dokter dan linimasa rekam medis dikunci dengan gembok visual dan banner peringatan edukatif.
- **Integrasi 100% Seluruh Skema Prisma ke Transaksi Basis Data PostgreSQL**:
  - Pembangunan suite Server Actions lengkap di `lib/actions/`:
    - `appointment.ts`: `createAppointmentServerAction`, `getAppointmentsServerAction`, `assignDpjpServerAction`, `updateAppointmentStatusServerAction` (tabel `appointments` & `active_encounters`).
    - `triage.ts`: `submitTriageServerAction` (tabel `triage_assessments`).
    - `consent.ts`: `getAccessGrantsServerAction`, `grantAccessServerAction`, `revokeAccessServerAction` (tabel `access_grants`).
    - `faskes.ts`: `getFaskesListServerAction`, `getFaskesDetailServerAction`, `toggleFaskesKillSwitchServerAction` (tabel `faskes`).
    - `ticket.ts`: `createTroubleTicketServerAction`, `getTroubleTicketsServerAction`, `resolveTroubleTicketServerAction` (tabel `trouble_tickets`).
  - Seluruh interaksi formulir pengguna di peramban (Booking antrean, Triase fisik, Penugasan DPJP ber-PIN, 1-Click Revoke, Pelaporan kendala, dan Saklar Ransomware Kill-Switch) kini langsung menulis dan membaca ke PostgreSQL fisik.
- **Alur Pendaftaran Pasien Baru & Siklus e-KYC Terintegrasi Basis Data (`User` & `KycSubmission`)**:
  - Penambahan kolom masukan **Kata Sandi Akun** dan **Konfirmasi Kata Sandi** (minimal 6 karakter) pada `RegisterPasienSchema` (`lib/validations/auth.ts`) dan form antarmuka `/register/pasien`.
  - Pembangunan Server Action `registerPasienServerAction`: melakukan mutasi transaksional ke PostgreSQL yang menyimpan akun `User` (dengan status `PENDING`), profil `Patient` (nomor MRN otomatis), dan berkas `KycSubmission` ber-watermark.
  - Pembangunan Server Action `approveKycServerAction` & `rejectKycServerAction`: saat Admin Kemenkes menyetujui e-KYC di `/admin/verifikasi-kyc`, status akun `User` di PostgreSQL seketika berubah menjadi `VERIFIED`.
  - Pembaruan `loginServerAction`: memvalidasi kredensial pengguna baru langsung terhadap database PostgreSQL; jika akun masih berstatus `PENDING`, sistem menolak masuk dengan pesan informatif kepatuhan verifikasi Kemenkes.
- **Integrasi Basis Data PostgreSQL Riil & Prisma 7 ORM (`prisma/` & `lib/db/`)**:
  - Konfigurasi Prisma 7 ORM (`prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg`) dengan connection pool PostgreSQL (`pg`).
  - Pemodelan skema relasional 16 entitas (`prisma/schema.prisma`) dengan pemisahan folder backend yang terisolasi dari UI (`prisma/`, `lib/db/prisma.ts`, `lib/actions/`).
  - Eksekusi migrasi fisik SQL (`prisma/migrations/`) ke database PostgreSQL lokal `resilio_health`.
  - Pembangunan dan eksekusi skrip seeder idempoten (`prisma/seed.ts`) menggunakan pola **`upsert`** pada 16 model entitas untuk memastikan keamanan eksekusi berulang tanpa pelanggaran batasan unik.
- **Implementasi Server Actions ("use server") & Stateful Session Cookies**:
  - Pembangunan modul Server Action `lib/actions/clinical.ts`: mengimplementasikan pipeline mutasi klinis 6-tahap (Sesi -> Validasi Bentuk Zod -> Validasi Semantik Alergi UR-T10 -> Mutasi Enkripsi AES-GCM/HMAC -> `revalidatePath` -> `redirect`).
  - Pembangunan modul Server Action `lib/actions/auth.ts`: autentikasi server dengan penerbitan cookie sesi `resilio_session_token` berstatus `HttpOnly: true`, `SameSite: "lax"`, `Max-Age: 14400` (4 jam) yang terintegrasi dengan *Stateful Session Store* di server (`SERVER_ACTIVE_SESSIONS`) untuk mendukung *Instant Revocation* (UU PDP No. 27/2022).
  - Penghapusan sesi dan pemusnahan cookie via `logoutServerAction()` saat pengguna keluar.
- **Implementasi Skema Validasi Tipe Aman Zod v4 (`lib/validations/`)**:
  - Instalasi pustaka `zod` (^4.6.7) dan implementasi layer skema validasi terpusat:
    - `clinical.ts`: `PemeriksaanKlinisSchema` memvalidasi keluhan (S) 10–1.000 karakter, batas rentang fisiologis tanda vital (sistolik 70–250, diastolik 40–150, detak 40–220 bpm, suhu 30–45°C, SpO2 50–100%), daftar diagnosis resmi ICD-10 (`z.enum`), dan kotak centang konfirmasi medikolegal sebelum enkripsi.
    - `auth.ts`: `LoginSchema`, `RegisterPasienSchema` (validasi NIK regex 16 digit & kelengkapan berkas KYC), dan `RegisterNakesSchema` (validasi STR & SIP KKI/Dinkes).
    - `triage.ts`: `TriaseSchema` (parameter triase nakes), `WalkInAdmisiSchema` (pendaftaran loket), dan `AssignDpjpSchema` (pencocokan 6-digit PIN persetujuan).
    - `patient.ts`: `BookingSchema`, `TroubleTicketSchema`, dan `ConsentGrantSchema`.
  - Integrasi validasi formulir sisi klien dengan penanganan galat inline interaktif dan banner kesalahan informatif pada 7 modul utama.
  - Penambahan berkas uji unit otomatis `tests/validations.test.ts` (15 skenario uji positif, negatif, dan batas; total 19 unit test lulus 100%).
- **Arsitektur Modular 30 Rute Next.js**:
  - Restrukturisasi total dari prototipe monolitik ke Next.js 15 App Router dengan pemisahan wilayah publik `(auth)` dan 4 domain peran terproteksi `(dashboard)`.
  - Pembangunan subsistem baru: **Staf Nakes Faskes** (`app/(dashboard)/staf/`) yang mencakup admisi antrean walk-in, triase tanda vital fisik (Hijau/Kuning/Merah), penugasan DPJP, dan administrasi rujukan antar faskes.
  - Implementasi *Progressive Web App (PWA)* dengan engine IndexedDB lokal berkapasitas besar untuk mengatasi batas 5 MB `localStorage`.
- **Pengalaman Pengguna & Aksesibilitas Enterprise**:
  - Pustaka komponen vektor SVG monokrom profesional (`components/ui/Icons.tsx`) menggantikan seluruh emoji/simbol dekoratif.
  - Pustaka *Shimmer Skeleton* animasi berkilau (`components/ui/Skeleton.tsx`) dan konvensi resmi `loading.tsx` serta `error.tsx` untuk mencegah *layout shift* saat transisi rute.
  - Penanganan gangguan jaringan (*Offline-First Banner Notice*) dengan saklar simulasi pemutus koneksi (*Simulasi Putus* & *Pulihkan*).
  - Tampilan sepenuhnya responsif pada perangkat seluler (iPhone SE 375px), tablet, hingga layar monitor desktop tanpa *horizontal overflow*.

### Kriptografi (Kripto & KKS)
- **Enkripsi Citra Medis Biner (Blob Engine)**:
  - Dukungan berkas citra radiologi klinis (Foto Rontgen Thorax, USG Abdomen, Scan Lab, EKG). Berkas biner dienkripsi menggunakan AES-256-GCM dan diverifikasi dengan tag HMAC-SHA256 tersendiri di sisi peramban.
- **Zero-Knowledge Architecture**:
  - Seluruh isi formulir SOAP medis dan citra radiologi dienkripsi di peramban sebelum tersimpan di server. Admin regulator dan penyedia database hanya mengelola *opaque ciphertext*.
- **Prinsip Fail-Closed**:
  - Modifikasi sekecil 1 bit pada ciphertext atau IV korup seketika menolak proses dekripsi demi menjamin integritas data hukum medikolegal.
- **Pengujian Kriptografi Otomatis**:
  - 4 skenario unit test Vitest lulus 100% (`tests/crypto.test.ts`).

### Keamanan Komputasi dan Siber (KKS)
- **Zero-Trust BOLA / IDOR Gatekeeper & Active Encounter Ticket**:
  - Akses dokter terhadap rekam medis pasien dikunci secara atomik melalui tiket pertemuan aktif (*Active Encounter Ticket*) yang diverifikasi via PIN 6-digit pasien di loket triase. Dokter non-DPJP diblokir HTTP 403 Forbidden dan dicatat ke SIEM.
- **Protokol Akses Darurat IGD (Break-Glass Protocol)**:
  - Dokter IGD dapat membuka rekam medis pasien koma/kritis dengan wajib memilih indikasi kegawatan klinis (ISO 27799 / HIPAA); sistem seketika memicu alarm prioritas tinggi (*High-Severity Alert*) ke dasbor SIEM Admin Kemenkes.
- **Perlindungan Identitas e-KYC (Auto-Watermarking Canvas)**:
  - Kanvas peramban membubuhkan teks digital permanen *"HANYA UNTUK VERIFIKASI RESILIO-HEALTH - [TANGGAL]"* di atas foto KTP asli dan swafoto wajah sebelum berkas diunggah.
- **Integritas Medis & Immutable Addendum (Permenkes No. 24/2022)**:
  - Rekam medis yang telah ditandatangani bersifat permanen. Koreksi wajib menggunakan revisi bertingkat (*Addendum Versi 2*) berstempel waktu.
- **Deteksi Otomatis Kontraindikasi Alergi Klinis (UR-T10)**:
  - Peringatan merah berkedip saat dokter mengetik resep obat yang bertentangan dengan alergi pasien.
- **Ransomware Kill-Switch**:
  - Saklar pembeku akses faskes terinfeksi malware dari gateway RME nasional.

---

## [v0.1] - 2026-10-13 — Milestone 1 (Fondasi Responsif & Kriptografi Awal)
- Implementasi AES-256-GCM menggunakan Web Crypto API native (`lib/crypto/aes.ts`).
- Implementasi HMAC-SHA256 untuk verifikasi integritas data (`lib/crypto/hmac.ts`).
- Penambahan 4 skenario unit test otomatis pada `tests/crypto.test.ts` (uji positif, negatif, dan batas).
- Pembuatan antarmuka hub multi-peran awal di `/beranda`.
- Optimasi aksesibilitas WCAG 2.1 AA mencapai skor Lighthouse Accessibility $\ge 90$.
- Penyusunan dokumen STRIDE awal, Risk Register, DFD, dan Keterlacakan.
