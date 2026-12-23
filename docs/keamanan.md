# Laporan Keamanan Aplikasi Web (PAW Tugas 3 — `v0.3`) — JagaMedis

Dokumen ini menjadi laporan keamanan lengkap **Milestone 3 (PAW `v0.3`)** dan tersinkronisasi dengan dokumentasi keamanan KKS ([`docs/KKS/security/keamanan.md`](./KKS/security/keamanan.md), [`docs/KKS/Tugas3/LaporanTugas3_KKS.md`](./KKS/Tugas3/LaporanTugas3_KKS.md)) serta Kriptografi ([`docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`](./cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md)).

---

## 1. Pilihan Pustaka Autentikasi & Pertahanan Berlapis (`CVE-2025-29927`)

- **Pustaka Terpilih**: **Better Auth `1.7.30`** terpadu penuh (`lib/auth.ts`, `app/api/auth/[...all]/route.ts`, `lib/auth/better-auth-session.ts`) pada 4 tabel PostgreSQL (`users`, `sessions`, `accounts`, `verifications`).
- **Dua Alasan Teknis**:
  1. **Session Persisten Server-Side & Kontrol Kebijakan Klinis**: Better Auth menyimpan sesi di PostgreSQL (`sessions`) sehingga mendukung pencabutan seketika (*instant revocation*), TTL klinis **4 jam (`14400` detik)** sesuai NIST SP 800-63B & ISO 27799, custom hashing **`bcryptjs` (`$2b$10$`, <4 KB RAM/hash)** yang aman dari OOM pada VM/Docker, serta atribut **`input: false`** pada `role`, `status`, dan `username` untuk mencegah *mass-assignment* eskalasi hak akses saat registrasi.
  2. **Kedaulatan Data *Offline-First* & Ekosistem Next.js 16**: Mendukung integrasi native App Router (`nextCookies()`), berjalan 100% *self-hosted* tanpa ketergantungan SaaS eksternal (kepatuhan UU PDP No. 27/2022), dan siap diperluas dengan plugin resmi TOTP `RFC 6238` / Email OTP (`P-08b`).
- **Pertahanan Berlapis terhadap `CVE-2025-29927`**:
  - `proxy.ts` hanya bertindak sebagai gerbang optimistik *outer perimeter* melalui `getSessionCookie(request)` untuk mengalihkan tamu tanpa cookie ke `/login`.
  - Karena celah *middleware/proxy bypass* seperti **`CVE-2025-29927`** (header internal `x-middleware-subrequest`) membuktikan bahwa gerbang tepi semata tidak cukup, **100% Route Handler (`/api/v1/*`) dan Server Action (`features/**`, `app/dasbor/actions.ts`)** memverifikasi ulang tanda tangan HMAC sesi Better Auth ke PostgreSQL (`sessions.expiresAt`), memeriksa peran RBAC (`allowedRoles` / `boleh`), dan menegakkan kepemilikan/consent objek melalui `requireSession()`, `requireApiSession()`, atau `ambilSesi()`/`sesiWajib()` (`lib/dal.ts`).

---

## 2. Matriks Akses 4 Peran + Tamu & Aturan Kepemilikan Data

| Resource : Aksi | Tamu | `pasien` | `staf` | `nakes` | `admin` | Guard Server-Side |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `faskes:lihat` (`GET /api/v1/faskes`, `/items`) | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | Publik tervalidasi Zod |
| `faskes:kelola` (`POST/PATCH/DELETE /api/v1/faskes*`, `/quarantine`) | `401` | `403` | `403` | `403` | **Ya** | `requireApiSession(["admin"])` |
| `item:kelola` (`GET/PATCH/DELETE /api/v1/items/[id]`) | `401` | Pemilik (`404` non-pemilik) | Pemilik (`404`) | Pemilik (`404`) | **Ya** | `ambilSesi()` + `cakupanItem()` |
| `appointments:daftar` (`GET/POST /api/v1/appointments`) | `401` | Milik sendiri | Faskes sendiri | DPJP/dokter terkait | **Ya** | Scope RBAC + `patientId` |
| `appointments:triase` (`POST /check-in`, `PUT /triage`, `POST /assign-dpjp`) | `401` | `403` | **Ya** (+ PIN 6-digit) | Triase saja (`PUT`) | **Ya** | `requireApiSession` + PIN check |
| `medical-records:baca` (`GET /api/v1/medical-records*`) | `401` | Milik sendiri (`403` lain) | `403` | Dengan Consent/Encounter (`403` tanpa izin) | Metadata saja (`encryptedPayload: null`) | Anti-BOLA + `IDOR_BLOCKED` |
| `medical-records:tulis` (`POST /medical-records`, `/addenda`) | `401` | `403` | `403` | **Ya** (dengan Consent + Faskes tidak `QUARANTINED`) | `403` | `requireApiSession(["nakes"])` + AEAD + Ed25519 |
| `medical-records:ubah/hapus` (`PUT/DELETE /medical-records/[id]`) | `405` | `405` | `405` | `405` | `405` | Immutable Permenkes 24/2022 (`Allow: GET`) |
| `access-grants:kelola` (`POST /access-grants`, `/revoke`) | `401` | Milik sendiri (`403` lain) | `403` | `403` | Revoke saja | Anti-BOLA + `REVOKE_CONSENT` |
| `break-glass:darurat` (`POST /api/v1/break-glass`) | `401` | `403` | `403` | **Ya** (Faskes aktif) | `403` | `CRITICAL` SIEM alert atomik |
| `referrals:kelola` (`GET/POST/PATCH /api/v1/referrals*`) | `401` | Baca & `CANCELLED` sendiri | Faskes asal/tujuan | Faskes asal/tujuan + tanda tangan `Ed25519` | **Ya** | Scope lintas faskes + Anti-BOLA |
| `keys:siklus-hidup` (`/nakes/kunci-digital`) | `401` | `403` | `403` | Kunci sendiri (`generate`/`rotate`/`revoke`) | Audit registri & cabut darurat | `requireSession(["nakes","admin"])` |
| `verifications:kyc/kyd` (`GET/PATCH /api/v1/verifications/*`) | `401` | `403` | `403` | `403` | **Ya** | `requireApiSession(["admin"])` |
| `audit-logs:baca` (`GET /api/v1/audit-logs`) | `401` | Log diri sendiri (`403` lain) | `403` | `403` | Global SIEM + `integrityDigestSha256` | Scope + Anti-BOLA |
| `pengguna:lihat` (`GET /api/v1/pengguna`) | `401` | `403` | `403` | `403` | **Ya** (DTO minimal) | `boleh(pengguna, "pengguna:lihat")` |

### Tabel Kepemilikan Objek (*Object-Level Ownership*)
| Tabel / Entitas | Kolom Pemilik | Peran yang Dapat Melewati Kepemilikan |
| :--- | :--- | :--- |
| `faskes` (`/api/v1/items/[id]`) | `pemilik_id` (`pemilikId`) | `admin` (`ADMIN`) |
| `medical_records`, `appointments`, `access_grants`, `family_members`, `referrals` | `patient_id` (`patientId`) | `nakes` (hanya bila memiliki `access_grants` aktif / `active_encounters` / `Break-Glass`), `staf` (hanya antrean/rujukan faskes sendiri), `admin` (metadata/audit) |
| `doctor_signing_keys` | `doctor_id` (`doctorId`) | `admin` (hanya membaca kunci publik & pencabutan darurat; kunci privat tidak pernah diekspos) |
| `trouble_tickets` | `reporter_id` (`reporterId`) | `admin` |

---

## 3. Tabel Risiko, Kontrol Mitigasi & Alasan Pemilihan (7 Kategori OWASP Top 10:2025)

| No | Kategori OWASP Top 10:2025 | Permukaan Serangan & Ancaman | Kontrol Mitigasi & Bukti di JagaMedis (`v0.3`) | Alasan Pemilihan Mitigasi | Status |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | **A01:2025 — Broken Access Control** | Seluruh 36 endpoint `/api/v1/*` & Server Actions (BOLA/IDOR lintas pasien, BFLA eskalasi fungsi admin, bypass `proxy.ts` `CVE-2025-29927`) | Verifikasi sesi Better Auth di setiap handler, `cakupanItem` (`404` anti-enumerasi pada `/items/[id]`), `hasValidGrantForDoctor` + PIN 6-digit (`403` + `IDOR_BLOCKED`), 20/20 uji `access-control.test.ts` & 4/4 `item-idor.test.ts`. | Pengamanan di level handler/DAL memastikan *defense-in-depth* bila perimeter edge/proxy dilewati; `404` pada objek privat mencegah *object existence enumeration*. | **Ditutup & Teruji** |
| 2 | **A02:2025 — Security Misconfiguration** | `next.config.ts`, `docker/nginx-unprivileged.conf`, `docker-compose.yml`, `.gitignore` (clickjacking, MIME sniffing, header `X-Powered-By`, port DB terbuka, plaintext HTTP) | 6 header keamanan Next.js (`CSP`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`), `poweredByHeader: false`, Nginx TLS 1.3/1.2 + HSTS (`gateway:8443`), `app`/`db` non-root tanpa `ports:`, `cap_drop: ALL`. | Penghilangan fingerprint header & pembatasan port internal langsung memangkas permukaan serangan jaringan sesuai CIS Docker Benchmark tanpa menambah latensi aplikasi. | **Ditutup & Teruji** |
| 3 | **A03:2025 — Software Supply Chain Failures** | `package.json`, `Dockerfile` (CVE pustaka transitif atau base image rentan) | Pinning `overrides` (`cross-spawn`, `effect`, `mysql2@^3.27.0` menutup `GHSA-f763-mv98-7rv9` tanpa `audit fix --force`, `sharp`), `.github/dependabot.yml` mingguan (maks. 5 PR), `npm audit --omit=dev --audit-level=high` (`0 vulnerabilities`, exit code `0`, bukti di `docs/bukti/audit-modul-12.txt`), `node:24-alpine` multi-stage `npm prune --omit=dev` + hapus `npm`/`npx`/`yarn` di runner, Trivy **0 CVE**, CycloneDX 1.7 SBOM (`237` komponen). | Multi-stage pruning + overrides non-breaking + Dependabot + SBOM menutup kerentanan transitif (termasuk `mysql2` yang tidak dipakai runtime PostgreSQL) tanpa menurunkan versi mayor Prisma. | **Ditutup (`0` CVE)** |
| 4 | **A05:2025 — Injection (SQLi & XSS)** | Filter `?q=` (`/items`, `/faskes`, `/audit-logs`), formulir SOAP & rujukan (SQLi & Stored/Reflected XSS) | 100% query terparameterisasi Prisma ORM 7 (zero `$queryRawUnsafe`), validasi ketat Zod v4 (`z.strictObject`, batas panjang), rendering JSX React tanpa `dangerouslySetInnerHTML`. | Parameterisasi ORM memisahkan sintaks SQL dari data masukan secara struktural, sementara validasi Zod memblokir payload anomali sebelum menyentuh lapisan DB. | **Ditutup & Teruji** |
| 5 | **A07:2025 — Authentication Failures** | `/api/auth/[...all]`, `/api/v1/auth/session`, `lib/auth.ts` (brute-force, account enumeration `CWE-204`, injeksi role saat signup) | Better Auth `1.7.30` + `bcryptjs` (`$2b$10$`), TTL sesi 4 jam, `input: false` pada `role`/`status`, pesan gagal seragam, sliding-window rate limiter (`HTTP 429` + `Retry-After`). | `bcryptjs` tahan OOM di container RAM terbatas sekaligus lambat bagi brute-force; pesan seragam + dummy hash mencegah enumerasi akun oleh penyerang. | **Ditutup (Residual: MFA `P-08b`)** |
| 6 | **A08:2025 — Software or Data Integrity Failures** | Penyimpanan RME, Addendum, Lampiran Biner, Outbox PWA, Surat Rujukan (manipulasi ciphertext/payload, *record swapping*, pemalsuan penandatangan dokter) | `HKDF-SHA256` + `AES-256-GCM` + `AAD` + Web Crypto `HMAC-SHA256` (Fail-Closed) + **Tanda Tangan Digital `Ed25519` (RFC 8032)** + Key Wrapping `KEK` + siklus hidup `ACTIVE`/`ROTATED`/`REVOKED`/`COMPROMISED` (`tests/public-key-crypto.test.ts` 11/11 lulus). | AEAD + AAD melindungi integritas & kerahasiaan data pasien secara simetris, sedangkan `Ed25519` memberi bukti asimetris non-repudiation dokter penerbit lintas faskes. | **Ditutup & Teruji** |
| 7 | **A09:2025 — Security Logging & Alerting Failures** | `lib/audit/siem-emitter.ts`, `lib/audit-log.ts`, `security/detection/` (serangan brute-force/IDOR/tamper tidak terdeteksi atau log membocorkan kunci/token) | Emitter JSON 1-baris UTC ISO-8601 dengan redaksi otomatis rahasia, `security_audit_logs` + `integrityDigestSha256`, 4 aturan deteksi (`RULE-01`..`RULE-04` teruji `TP=4, FP=0, Precision=100%`), serta 3 playbook IR (`PB-01`..`PB-03`). | Format JSON UTC seragam mempermudah korelasi aturan deteksi otomatis dan redaksi regex mencegah rahasia/kunci bocor ke berkas log. | **Ditutup & Teruji** |

---

## 4. Laporan Pengujian API & Keamanan Terverifikasi

### 4.1 Tabel Skenario Pengujian Keamanan & API (Otomatis & Live HTTP)

| ID Uji | Kategori | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual Terverifikasi | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **SEC-01** | Tanpa Sesi (`401`) | Akses `GET /api/v1/medical-records`, `/api/v1/audit-logs`, `/api/v1/pengguna` tanpa cookie sesi (`simulate-attacks.sh` & `access-control.test.ts`) | Seluruhnya ditolak `HTTP 401 Unauthorized` (`application/problem+json`) tanpa kebocoran data pasien | `HTTP 401` pada ketiga endpoint di live `https://127.0.0.1:8443` dan lulus 100% di `tests/access-control.test.ts` (`N02`) | **LULUS** |
| **SEC-02** | Peran Tidak Sesuai / BFLA (`403`) | `pasien` / `nakes` memanggil `PATCH /api/v1/faskes/FAS-01/quarantine`; `staf` memanggil `POST /api/v1/medical-records` | Ditolak `HTTP 403 Forbidden` (RFC 9457) + log audit `IDOR_BLOCKED` tercatat | `HTTP 403` + `IDOR_BLOCKED` lulus di `tests/access-control.test.ts` (`N03`, `N08`, `N09`) | **LULUS** |
| **SEC-03** | Kepemilikan Objek / BOLA (`403`/`404`) | `pasien` `P-101` membaca RME/citra/izin `P-102`; `nakes` tanpa consent membaca RME `P-101`; user non-pemilik `PATCH /api/v1/items/FAS-MOD11-ANI-1` | Ditolak `HTTP 403` pada RME/consent (`N04–N07`) dan `HTTP 404` anti-enumerasi pada `/api/v1/items/[id]` | `HTTP 403` (4/4 tes) + `HTTP 404` (live curl & 4/4 `tests/api/item-idor.test.ts`, 7/7 `tests/api/akses-item.test.ts`) | **LULUS** |
| **SEC-04** | Brute-Force & Anti-Enumeration (`401 -> 429`) | Kirim 7–11 percobaan login kata sandi salah beruntun ke `/api/auth/sign-in/email` & `/api/v1/auth/session` | Pesan gagal seragam `HTTP 401`, lalu diblokir `HTTP 429 Too Many Requests` + header `Retry-After` | Live HTTPS `https://127.0.0.1:8443` & localhost: `401 -> 429`; `tests/v034-auth-hardening-ux.test.ts` 4/4 lulus | **LULUS** |
| **SEC-05** | SQL Injection (`A05`) | Kirim payload `q=%' OR 1=1-- ` pada `GET /api/v1/items` | Parameterisasi Prisma memperlakukan payload sebagai string literal, tidak membocorkan baris lain (`[]`) | Live curl mengembalikan `[]` (tersimpan di `docs/bukti/a05-sql-sesudah.txt`) | **LULUS** |
| **SEC-06** | Header Keamanan & TLS (`A02`) | Cek header `scripts/cek-header.mjs` & `https://127.0.0.1:8443/api/health` (`collect-kks-tugas3-evidence.sh`) | 6/6 header wajib aktif, `x-powered-by` tidak dikirim, `TLSv1.3` + `HSTS` aktif, redirect `8080 -> 8443` (`301`) | `6/6` header terpasang, `x-powered-by: BERSIH`, `TLSv1.3` (`TLS_AES_256_GCM_SHA384`), `HSTS max-age=31536000`, `301` (`security/tls-check.txt`) | **LULUS** |
| **SEC-07** | Integritas Kriptografi & `Ed25519` (`A08`) | Uji modifikasi 1 bit ciphertext/HMAC/RME/Rujukan, kunci publik salah, KEK/AAD salah, rotasi & kompromi kunci | 100% ditolak *Fail-Closed* tanpa fallback lemah | `tests/crypto.test.ts` (11/11) & `tests/public-key-crypto.test.ts` (11/11) lulus | **LULUS** |
| **SEC-08** | Kontrak REST API v1, OpenAPI 3.1 & Cuaca Eksternal | Uji 36 route `/api/v1/*`, `405` immutability RME, fallback Open-Meteo, & validasi Redocly OpenAPI 3.1 | Seluruh tes Vitest lulus & Redocly `0` error | `v035-rest-api-v1.test.ts` (19/19), `api-v1-phase-b.test.ts` (8/8), `faskes*.test.ts` (17/17), `cuaca*.test.ts` (6/6), Redocly `0` error | **LULUS** |
| **SEC-09** | Deteksi SIEM & Audit Rahasia (`A09`) | Jalankan `evaluate-logs.mjs --self-test` & `gitleaks detect --source . --redact` | 4/4 aturan memicu TP tanpa FP pasca-tuning; `0` kebocoran rahasia di riwayat Git | `TP=4, FP: 2 -> 0, Precision=100%`; Gitleaks `42 commits scanned, no leaks found` (`security/gitleaks.json`: `[]`) | **LULUS** |

### 4.2 Ringkasan Eksekusi Suite Terverifikasi
- **Suite Otomatis Vitest Penuh**: **20/20 berkas, 155/155 skenario lulus** terhadap PostgreSQL 17 (`resilio_health` & `produk_test`).
- **Kualitas Kode & Build**: `npm run lint` (`0` error/warning), `npx tsc --noEmit` (`0` error), `npm run build` (`60/60` halaman).

---

## 5. Keterbatasan & Risiko Residual yang Masih Terbuka
1. **CSP `'unsafe-inline'` & `'unsafe-eval'`** pada `next.config.ts` masih dipertahankan untuk kompatibilitas pengembangan Next.js; migrasi ke CSP berbasis *nonce* dijadwalkan untuk deployment produksi publik.
2. **Batas Memori Kunci Klien (`RSK-02`)**: `patients.encryption_key_hex` masih dimuat ke memori JS browser terotorisasi untuk dekripsi SOAP, dan kunci privat `Ed25519` dokter masih dibungkus `KEK` di sisi server; migrasi ke *passphrase-based key wrapping* (`PBKDF2`/`Argon2id`) & *WebAuthn/HSM signing* masuk *roadmap* `v1.0` (`P-10`).
3. **Rate Limiter In-Memory (`lib/auth/rateLimit.ts`)**: Perlu migrasi ke store terdistribusi (Redis) jika aplikasi dijalankan multi-replika.
4. **MFA Berjenjang (`P-08b`)**: TOTP `RFC 6238` / Email OTP untuk `nakes`, `staf`, dan `admin` direncanakan pada rilis `v0.4`.
5. **External Trusted Timestamping (`GAP-02`)**: `signed_at` tanda tangan `Ed25519` saat ini memakai jam UTC server lokal; peningkatan ke RFC 3161 TSA masuk *roadmap* `v1.0` (`P-12`).
