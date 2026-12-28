# JagaMedis — Hospital Information System (HIS)

JagaMedis (sebelumnya Resilio-Health) adalah sistem informasi rekam medis rumah sakit berbasis web yang mengintegrasikan antarmuka responsif dan aksesibel, protokol pengawasan otorisasi *Zero-Trust*, ketahanan *Offline-First* (PWA & IndexedDB), serta perlindungan kerahasiaan dan integritas data klinis *end-to-end* menggunakan Web Crypto API standar W3C.

Repositori ini digunakan secara berkelanjutan sepanjang semester untuk tiga mata kuliah terpadu (status aktual: **`v0.3.8` / Siap Tag `v0.3` & `sec-0.3` — Tugas 3 Terpadu PAW, Kriptografi `Ed25519`, & KKS TLS/SIEM/IR**):
1. **Pengembangan Aplikasi Web (PAW — `v0.3`)** — Arsitektur *Hybrid Feature-Modular* (`features/`, 100% berkas $\le 350$ LOC), Isolasi Tegas 3-Lapisan Client/Server (`import "server-only"` vs `lib/client/` vs Isomorphic Shared), **REST API v1 Modular 1-Metode-1-Berkas (`36` route `/api/v1/*` = 60 handler di `lib/api/handlers/` + `5` utilitas/auth `/api/*` = `41` Route Handlers)** berstandar RFC 9457 & OpenAPI 3.1, Autentikasi Better Auth `1.7.30` Terpadu (`lib/auth.ts`, `lib/otorisasi.ts`, `lib/dal.ts`), pembersihan halaman praktikum tak terhubung, laporan keamanan [`docs/keamanan.md`](docs/keamanan.md), Offline-First PWA, & WCAG 2.1 AA/AAA
2. **Kriptografi (`v0.3`)** — Zero-Knowledge AEAD (`lib/crypto/hex.ts` Strict Hex Fail-Closed + `HKDF-SHA256` RFC 5869 + `AES-256-GCM` + `AAD` + *Constant-Time* Web Crypto `HMAC-SHA256`) + **Tanda Tangan Digital Asimetris `Ed25519` (RFC 8032 / W3C Web Crypto)** untuk non-repudiation RME & Surat Rujukan, **Key Wrapping `KEK` (`SIGNING_KEY_WRAP_SECRET`)**, registri kunci publik e-KYD (`doctor_signing_keys`, **21 model & 17 enum**), siklus hidup kunci (`ACTIVE`/`ROTATED`/`REVOKED`/`COMPROMISED`) di `/nakes/kunci-digital`, [`tests/public-key-crypto.test.ts`](tests/public-key-crypto.test.ts), [`docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`](docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md), & `ADR-25`/`ADR-26` di [`KEPUTUSAN.md`](KEPUTUSAN.md)
3. **Keamanan Komputasi dan Siber (KKS — `sec-0.3`)** — Reverse proxy non-root **HTTPS TLS 1.2/1.3 + HSTS** (`gateway:8443`), `app` & `db` non-root tanpa `ports:` (`cap_drop: ALL`), emitter log **SIEM JSON UTC** (`lib/audit/siem-emitter.ts`) dengan redaksi otomatis, mesin deteksi 4 aturan (`security/detection/evaluate-logs.mjs` — FP `2 -> 0`, Precision `100%`), skrip backup/restore terverifikasi SHA-256 (`scripts/backup-restore-test.sh`), 3 playbook IR (`PB-01`..`PB-03`), BCP RTO/RPO, laporan tabletop, & [`docs/KKS/Tugas3/LaporanTugas3_KKS.md`](docs/KKS/Tugas3/LaporanTugas3_KKS.md) (Evaluasi Risiko `RSK-01`..`RSK-05` Sebelum vs Sesudah)

---

## 1. Konsep Produk & Permasalahan yang Diselesaikan

### 1.1 Latar Belakang & Permasalahan Dunia Nyata
Berdasarkan data insiden nyata hingga tahun 2026:
- **Kasus Change Healthcare (AS)**: Kebocoran lebih dari 190 juta rekam medis akibat kelumpuhan server pusat oleh serangan *ransomware*.
- **Data BSSN Indonesia**: Sebanyak 96% permasalahan keamanan digital di faskes bersumber dari kerentanan web (BOLA/IDOR, miskonfigurasi API, dan kebocoran token). Ketika server pusat down, faskes daerah kehilangan akses terhadap data pasien sehingga penanganan medis gawat darurat terhenti total (*Downtime Chaos*).
- **Single Point of Failure (SPOF)**: Integrasi API nasional (seperti SATUSEHAT) rentan lumpuh jika server pusat terganggu.

### 1.2 Solusi JagaMedis
JagaMedis menyelesaikan permasalahan tersebut dengan:
- **Ketahanan Offline-First PWA (PAW)**: Stasiun kerja nakes tetap dapat membuka data antrean dan menginput formulir pemeriksaan klinis ke IndexedDB lokal saat internet mati, lalu otomatis tersinkronisasi saat jaringan pulih.
- **Zero-Knowledge Storage (Kriptografi)**: Seluruh rekam medis klinis (SOAP: keluhan, tanda vital, diagnosa ICD-10, dan resep) dienkripsi di peramban menggunakan AES-256-GCM dan diberi tag integritas HMAC-SHA256 sebelum disimpan ke server atau media lokal.
- **Zero-Trust BOLA / IDOR Defense (KKS)**: Gateway API memverifikasi tiket izin aktif (`access_grants`) sebelum mengembalikan data medis pasien, memblokir percobaan IDOR seketika, serta menyediakan saklar darurat *kill-switch* untuk mengisolasi faskes yang terinfeksi ransomware.

---

## 2. Perkembangan Fitur Produk (Milestone 1 `v0.1` -> Milestone 2 `v0.2` -> Milestone 3 `v0.3`)

| Aspek Pengembangan | Milestone 1 (`v0.1`) — Antarmuka | Milestone 2 (`v0.2`) — Server & DB | Milestone 3 (`v0.3` / `sec-0.3`) — API, Auth, Kripto Kunci Publik & SecOps |
| :--- | :--- | :--- | :--- |
| **Penyimpanan & Layanan** | Mock memory & `localStorage`. | PostgreSQL 17 via Prisma ORM 7 (`@prisma/adapter-pg`), transaksi atomik 4 peran. | **36 REST API v1 modular** (60 berkas 1-metode-1-berkas di `lib/api/handlers/`), RFC 9457, OpenAPI 3.1, & **integrasi cuaca eksternal Open-Meteo** (`lib/eksternal/cuaca.ts` + `KartuCuaca` `<Suspense>`). |
| **Autentikasi & Otorisasi** | Variabel state klien. | Cookie HTTP-Only & Server Action guard. | **Better Auth `1.7.30` Terpadu** (`users`, `sessions`, `accounts`, `verifications`, 21 model & 17 enum), custom `bcryptjs` (`$2b$10$`), TTL 4 jam, `input: false`, anti-BOLA/IDOR, & `docs/keamanan.md` (7 OWASP Top 10:2025). |
| **Kriptografi & Integritas** | Dasar Web Crypto & tabel kebutuhan. | `HKDF-SHA256` + `AES-256-GCM` + `AAD` + `HMAC-SHA256` Fail-Closed. | **Tanda Tangan Digital `Ed25519` (RFC 8032)** pada RME, Addendum, & Surat Rujukan + Key Wrapping `KEK` + siklus hidup kunci (`ACTIVE`/`ROTATED`/`REVOKED`/`COMPROMISED`) di `/nakes/kunci-digital`. |
| **Keamanan Infrastruktur (KKS)** | Threat Model STRIDE (`sec-0.1`). | Hardening VM Ubuntu Lynis `58 -> 75`, Trivy `0` CVE, SBOM (`sec-0.2`). | **Nginx TLS 1.3/1.2 + HSTS** (`gateway:8443`), `app`/`db` non-root tanpa port host, Gitleaks `0` leak, backup/restore terukur SHA-256, SIEM UTC JSON + 4 aturan deteksi (`Precision 100%`), 3 playbook IR, BCP & tabletop. |

---

## 3. Arsitektur Domain & Peran Pengguna (Role Segregation)

Sistem menerapkan arsitektur modular Next.js App Router dengan pemisahan wilayah publik `(auth)` dan wilayah terproteksi `(dashboard)` yang terbagi ke dalam 4 domain peran:

### 1. Portal Mandiri Pasien (`app/(dashboard)/pasien/`) — UR-P01 s.d. UR-P12
- **Ringkasan Kesehatan & Kartu Darurat**: Kartu Resilio ID darurat berstatus KYC terverifikasi Dukcapil dan indikator riwayat alergi berbahaya.
- **Pencarian Faskes Pintar**: Menemukan RS, klinik, atau puskesmas berdasarkan keluhan gejala penyakit (Hipertensi, Jantung, Gigi, ISPA) atau spesialisasi.
- **Eksplorasi Profil Faskes & Dokter**: Meninjau jadwal dokter, nomor SIP terverifikasi, dan kuota antrean harian.
- **Pemesanan Jadwal, PIN & Auto-Consent**: Memesan antrean dengan penerbitan tiket izin akses digital otomatis dan 6-digit PIN persetujuan DPJP.
- **Linimasa RME & Grafik Tanda Vital**: Visualisasi tren fluktuasi tekanan darah sistolik/diastolik serta fitur dekripsi mandiri menggunakan kunci privat pasien.
- **Akses Citra Medis Terdekripsi**: Menampilkan hasil foto Rontgen, USG, atau scan lab terenkripsi yang diverifikasi dengan HMAC-SHA256.
- **Akun Tanggungan Keluarga**: Beralih akun untuk memantau rekam medis anak atau orang tua (Family Proxy Access).
- **Kedaulatan Izin (Consent Manager)**: Pemberian izin rujukan lintas faskes dan pencabutan hak akses instan (*1-Click Revoke*).
- **Audit Trail Pribadi & Laporan Kendala**: Transparansi log siapa dan kapan data medis dibuka (UU PDP) serta pelaporan kendala teknis ke Admin.

### 2. Meja Staf Nakes Faskes (`app/(dashboard)/staf/`) — UR-S01 s.d. UR-S04 [ROLE BARU]
- **Admisi & Check-in Antrean**: Memvalidasi kedatangan pasien booking dan mendaftarkan pasien walk-in via NIK langsung ke loket.
- **Triase & Tanda Vital Awal**: Perawat menginput tensi, suhu, berat/tinggi badan, dan memilah kegawatan pasien (Hijau/Kuning/Merah).
- **Penugasan DPJP (Active Encounter)**: Mengarahkan pasien ke dokter penanggung jawab poli dan menerbitkan tiket enkripsi sesi.
- **Administrasi Rujukan Faskes**: Memproses surat rujukan keluar dan menerima berkas rujukan masuk dari faskes lain.

### 3. Stasiun Kerja Dokter DPJP (`app/(dashboard)/nakes/`) — UR-T01 s.d. UR-T10
- **Antrean Pasien & Jadwal Harian**: Daftar periksa harian dengan status periksa (Menunggu, Sedang Diperiksa, Selesai) dan peringatan alergi kritis.
- **Pemeriksaan Klinis (SOAP Standar)**: Formulir anamnesis (S), tanda vital fisik (O), kode diagnosis internasional ICD-10 (A), dan *e-Prescription* (P) dengan enkripsi AES-256-GCM + tag HMAC-SHA256.
- **Lampiran Citra Medis Biner**: Mengunggah foto Rontgen, USG, scan lab, dan EKG terenkripsi di IndexedDB berkapasitas besar.
- **Peringatan Kontraindikasi Alergi Obat**: Peringatan otomatis mencolok jika resep obat yang diketik memicu alergi pasien.
- **Koreksi RME Berbasis Addendum**: Mekanisme revisi catatan medis bertingkat tanpa menghapus data lama (Permenkes 24/2022).
- **Pencarian Pasien via NIK (BOLA Guard)**: Validasi izin akses sebelum data dibuka; percobaan akses tanpa izin langsung diblokir 403 Forbidden.
- **Protokol Darurat IGD (Break-Glass)**: Akses darurat berstandar ISO 27799 / HIPAA untuk pasien koma/kritis di IGD dengan audit prioritas tinggi.
- **Ketahanan Offline (IndexedDB Engine)**: Operasional penuh saat internet faskes mati; data diantrekan secara terenkripsi di memori lokal.
- **Background Sync & Surat Rujukan**: Sinkronisasi otomatis ke server pusat setelah verifikasi HMAC lolos serta penerbitan surat rujukan digital antar faskes.

### 4. Konsol Pengawas Regulasi Admin (`app/(dashboard)/admin/`) — UR-A01 s.d. UR-A07
- **Ringkasan Eksekutif & Status Sistem**: Agregat antrean KYC/KYD, tingkat ancaman siber, dan status kesehatan faskes terintegrasi.
- **Verifikasi Visual e-KYC Pasien**: Antrean verifikasi kecocokan nomor NIK dengan dokumen foto fisik KTP asli ber-watermark otomatis dan swafoto wajah (liveness check).
- **Verifikasi Kredensial Dokter (e-KYD)**: Validasi nomor STR (Konsil Kedokteran) dan nomor SIP dokter sebelum wewenang penginputan RME diaktifkan.
- **Master Faskes & Ransomware Kill-Switch**: Pengelolaan direktori faskes dan tombol saklar darurat untuk mengisolasi faskes yang terinfeksi malware.
- **SIEM Live Security Feed**: Pemantauan real-time pencegahan BOLA/IDOR, anomali HMAC, dan audit aktivasi darurat Break-Glass.
- **Incident Center (Observabilitas Teknis)**: Resolusi tiket kendala pengguna dan pemantauan antrean gagal sinkron (*Failed Sync Queue*) tanpa pernah melihat isi rahasia medis pasien.

---

## 4. Kebutuhan & Rancangan Komponen Kriptografi Produk (Tugas 1 & Tugas 2)

### 4.1 Tabel Kebutuhan Kriptografi Data Produk (Minimal 3 Data $\rightarrow$ Tujuan Keamanan $\rightarrow$ Prioritas)

| Data Produk | Tujuan Keamanan | Prioritas | Mekanisme Terimplementasi |
| :--- | :--- | :---: | :--- |
| **Payload Rekam Medis Klinis (SOAP, Diagnosa, Resep)** | Kerahasiaan (*Confidentiality*), Integritas (*Integrity*), & Pengikatan Konteks | **Tinggi (P0)** | `HKDF-SHA256` (`extractable: false`) $\rightarrow$ `AES-256-GCM` (IV 96-bit CSPRNG, AAD `PATIENT\|RECORD\|V`, tag 128-bit) + `HMAC-SHA256` Web Crypto (`crypto.subtle.verify`) |
| **Citra Medis Diagnostik Biner (Rontgen, USG, Lab, EKG)** | Kerahasiaan Biner & Anti-Tamper saat Transit/Offline IndexedDB | **Tinggi (P0)** | `HKDF-SHA256` $\rightarrow$ `AES-256-GCM` Binary Blob (AAD `PATIENT\|RECORD\|IMG`) + `HMAC-SHA256` biner (`verifyHMACBytes` via Web Crypto) |
| **Kredensial Kata Sandi Pengguna (`users.password_hash`)** | Kerahasiaan Kredensial & Anti-*Brute Force* / *Rainbow Table* | **Tinggi (P0)** | `bcryptjs` Slow Hashing (`$2b$10$`, 10 salt rounds) + CWE-204 Dummy Hash + Rate Limiter `429` |
| **Token Sesi & Ekspor Audit Forensik SIEM** | Anti-Pembajakan Sesi & Bukti Integritas Log (*Tamper-Evident*) | **Menengah (P1)** | Token CSPRNG 256-bit di tabel `sessions` + Cookie `HttpOnly` + Digest `SHA-256` pada `/api/v1/audit-logs` |

### 4.2 Rancangan Komponen (Masukan–Proses–Keluaran, Representasi Data, & Sumber Keacakan)
- **Masukan**: Plaintext JSON SOAP / biner citra medis, `masterKeyHex` 256-bit (64 karakter hex strict `[0-9a-fA-F]`), konteks AAD (`PATIENT:{id}|RECORD:{id}|V:{v}` atau `IMG:{id}`), dan validasi bentuk ketat via `lib/crypto/hex.ts` (*Fail-Closed* menolak non-hex, whitespace, prefiks `0x`, panjang ganjil/salah).
- **Proses**: Validasi heksadesimal ketat $\rightarrow$ derivasi sub-kunci terpisah `encKey` & `macKey` via `HKDF-SHA256` (`lib/crypto/hkdf.ts`, tanpa fallback kunci mentah `legacy-aes`) $\rightarrow$ enkripsi `AES-256-GCM` (`lib/crypto/aes.ts`) $\rightarrow$ penandatanganan & verifikasi *constant-time* `HMAC-SHA256` via `crypto.subtle.verify("HMAC", ...)` (`lib/crypto/hmac.ts`).
- **Keluaran**: `{ encryptedPayload, ivHex, hmacDigest, aad }` terenkripsi penuh; kegagalan sekecil 1 bit langsung mengembalikan penolakan *Fail-Closed* + log `HMAC_MISMATCH`.
- **Representasi Data**: Heksadesimal presisi (`64` hex = 256-bit kunci/HMAC, `24` hex = 96-bit IV, minimal `32` hex = 16-byte tag GCM) tanpa karakter ambigu.
- **Sumber Keacakan**: W3C CSPRNG `globalThis.crypto.getRandomValues()` untuk setiap IV 96-bit baru, salt, dan token sesi (dilarang menggunakan `Math.random()`).
- **Dokumentasi Keputusan & Spesifikasi**: Lihat [`KEPUTUSAN.md`](KEPUTUSAN.md) dan [`docs/cryptography/CRYPTO_SPEC.md`](docs/cryptography/CRYPTO_SPEC.md).

---

## 5. Teknologi yang Digunakan (Tech Stack) & Integrasi Layanan Eksternal

Sistem JagaMedis (`v0.3.8` / target tag `v0.3` & `sec-0.3`) dibangun dengan arsitektur teknologi modern yang terbagi ke dalam lapisan antarmuka, backend/basis data, integrasi layanan eksternal, kriptografi, pengujian, serta keamanan infrastruktur:

| Lapisan / Kategori | Teknologi | Versi (`package.json` / Aktual) | Peran & Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router)** | `^16.5.3` | Framework React dengan Server Components, Cache Components (`"use cache"`), Route Groups (`(auth)`, `(dashboard)`), `proxy.ts`, dan optimasi Turbopack (di-patch bebas CVE Trivy & `GHSA-4f2j-f7g9-g3gf`). |
| **UI Library & Language** | **React & TypeScript** | `19.2.8` / `^5` | Antarmuka reaktif berbasis komponen modular, React Compiler, Hooks modern, serta pengetikan statis ketat lintas lapisan. |
| **Styling & Design System** | **Tailwind CSS** | `^4` | Utility-first CSS framework (`@tailwindcss/postcss`) untuk tata letak responsif, palet enterprise, dan ikon SVG monokrom tanpa emoji kasual. |
| **Typography** | **Google Fonts Montserrat** | `next/font` | Tipografi geometris bersih berstandar aksesibilitas WCAG 2.1 AA yang dioptimalkan secara lokal tanpa eksternal network request. |
| **Backend & REST API** | **Next.js Server Actions & Route Handlers** | Native (**41** Route Handlers) | Mutasi aman `"use server"` + **36 endpoint REST API v1 (`/api/v1/*` = 60 handler 1-metode-1-berkas di `lib/api/handlers/`) berstandar RFC 9457 & OpenAPI 3.1** + 5 utilitas/auth (`/api/*` termasuk `/api/auth/[...all]`). |
| **Database & ORM** | **PostgreSQL, Prisma ORM & `pg`** | `17.6` / `^7.10.1` / `^8.23.1` | Basis data relasional ACID dengan `@prisma/adapter-pg` dan **21 model + 17 enum** (termasuk `users`, `sessions`, `accounts`, `verifications`, `faskes.pemilik_id`, `referrals`, & `doctor_signing_keys`) berintegritas `onDelete: Restrict`. |
| **Data Validation Engine** | **Zod** | `^4.6.7` | Validasi tipe data ketat (*Type-Safe Schema Validation*) di sisi formulir peramban, Server Actions (termasuk reschedule jadwal), dan REST API v1 (`lib/validations/api/*`). |
| **Authentication & Authorization** | **Better Auth (`better-auth`)** | `1.7.31` (`^1.7.31`) | Mesin autentikasi & manajemen sesi terpadu (cookie HTTP-Only bertanda tangan HMAC `better-auth.session_token`, TTL 4 jam NIST SP 800-63B, `input: false`, custom `bcryptjs` hemat RAM) terintegrasi penuh ke `requireSession()`, `requireApiSession()`, & `lib/dal.ts`. |
| **Password Hashing** | **bcryptjs** | `^3.0.3` | Hashing kredensial *slow hash* Bcrypt (`$2b$10$`, 10 salt rounds) digunakan oleh custom password verifier Better Auth di `accounts` & `users`. |
| **External Service Integration** | **Open-Meteo Weather API** | REST Public (Gratis) | Integrasi prakiraan suhu faskes melalui modul server-only [`lib/eksternal/cuaca.ts`](lib/eksternal/cuaca.ts), endpoint proxy `GET /api/v1/cuaca`, dan komponen [`KartuCuaca.tsx`](components/KartuCuaca.tsx) pada `/pasien/faskes` dengan `<Suspense>` *loading*, *timeout* `AbortSignal.timeout(4000)`, validasi struktur respons, dan *graceful degradation*. |
| **Data Visualization** | **Recharts** | `^3.10.1` | Visualisasi grafik tren tanda vital dinamis (Sistolik, Diastolik, Detak Jantung) pada dashboard pasien sesuai Permenkes 24/2022. |
| **Cryptography (Simetris & Asimetris)** | **W3C Web Crypto API** | Native Standard | `lib/crypto/hex.ts` (strict hex), `HKDF-SHA256` RFC 5869, `AES-256-GCM` (IV 96-bit CSPRNG + AAD), `HMAC-SHA256` *constant-time* (`crypto.subtle.verify`), serta **`Ed25519` (RFC 8032 / FIPS 186-5)** + Key Wrapping KEK (`lib/crypto/signature.ts`). |
| **Offline-First Engine** | **PWA Service Worker, Manifest & IndexedDB** | Web Standard | `public/manifest.json`, Service Worker (`public/sw.js`), IndexedDB (`resilio_offline_db`), dan endpoint REST `POST /api/v1/sync/outbox` ber-verifikasi AEAD+HMAC. |
| **Testing & Linter** | **Vitest & ESLint** | `^5.1.2` / `^9` | **20 berkas uji otomatis (155 skenario lulus)** — mencakup unit kriptografi simetris & `Ed25519`, validasi Zod, RBAC/BOLA, WCAG/a11y, REST API v1 Core+Phase B, cuaca eksternal, otorisasi berlapis Better Auth + anti-IDOR, plus integrasi PostgreSQL; ESLint 9 (`0` error, `0` warning). |
| **Container, VM & SecOps** | **Docker, Lima (Ubuntu 22.04), Lynis, Trivy & Gitleaks** | `node:24-alpine` / `Lynis 3.0.7` / `Trivy 0.76.2` / `Gitleaks 8.30.1` | 3 container non-root (`gateway` HTTPS TLS 1.3/1.2 + HSTS di `:8443`, `app` UID 1000, `db` UID 70 tanpa port host), VM Ubuntu 22.04 LTS (`Lynis 58 -> 75`), Trivy **0 CVE**, SBOM CycloneDX 1.7 (`237` komponen), Gitleaks **0 leak**, SIEM detection (`Precision 100%`). |

### 5.1 Konfigurasi Environment (`.env.example`)
Salin [`.env.example`](.env.example) menjadi `.env` tanpa pernah memasukkan nilai rahasia ke Git:
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`: Koneksi PostgreSQL 17 (`docker-compose.yml` mewajibkan `${POSTGRES_PASSWORD:?}`).
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`: Kunci HMAC sesi Better Auth (>= 32 byte acak) & URL dasar aplikasi.
- `SIGNING_KEY_WRAP_SECRET`: Key Encryption Key (KEK) 256-bit (64 karakter hex, mis. `openssl rand -hex 32`) untuk membungkus kunci privat `Ed25519` dokter di PostgreSQL.
- `CUACA_API_URL`, `CUACA_API_KEY`: Endpoint layanan cuaca eksternal Open-Meteo (default `https://api.open-meteo.com/v1/forecast`, tanpa API key wajib).
- `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`: Saklar boolean (`true`/`false`) untuk tombol Quick Demo evaluasi lokal.

---

## 6. Akun Pengujian Evaluasi (4-Role Quick Demo)

Aplikasi menyediakan tombol *Quick Demo* pada halaman masuk (`/login` dan `/`) untuk kemudahan evaluasi:

| Peran | Identifier / Username | Kata Sandi | Deskripsi Hak Akses Peran |
| :--- | :--- | :--- | :--- |
| **Dokter (DPJP)** | `dr_andi` | `doctor123` | Spesialis Penyakit Dalam di RSUP Dr. Sardjito, akses SOAP, citra medis, Break-Glass, & Addendum |
| **Staf Nakes (Triase)** | `suster_maya` | `nurse123` | Perawat Triase & Admisi, check-in antrean, input triase fisik, & penetapan DPJP |
| **Pasien** | `budi` (atau NIK `3171012304800001`) | `patient123` | Pasien terverifikasi KYC, akses dekripsi mandiri RME & Rontgen, PIN DPJP, proxy keluarga |
| **Admin Regulator** | `admin` | `admin123` | Pengawas Kemenkes, verifikasi visual e-KYC/KYD, SIEM live monitor & kill-switch |

---

## 7. Struktur Direktori Repositori (Pemisahan Tegas Client-Side vs Server-Side)

Arsitektur berkas dibagi tegas ke 3 lapisan agar aman dari kebocoran bundel klien dan mudah dirawat:
- **Server-Side (`import "server-only"`, `"use server"`, `app/api/**`)**: `lib/db/prisma.ts`, `lib/auth.ts`, `lib/dal.ts`, `lib/auth/{better-auth-session,rateLimit}.ts`, `lib/api/{auth,problem,openapi-spec}.ts`, `lib/api/services/*`, `lib/layanan/{faskes,item}.ts`, `features/auth/guard.ts`, `features/*/queries.ts`, & Server Actions.
- **Client-Side (`"use client"`, `lib/client/`, `lib/storage/`)**: `lib/client/session.ts` (cache tampilan sesi), `lib/storage/indexedDb.ts`, `components/`, & workspace interaktif (zero kredensial/password di bundel browser).
- **Isomorphic Shared**: `lib/auth/{types,demoConfig}.ts`, `lib/otorisasi.ts`, `lib/crypto/{hex,hkdf,aes,hmac,index}.ts`, & skema Zod v4 di `lib/validations/`.

```text
.
├── proxy.ts                      # Next.js 16 Network Boundary Route Guard (getSessionCookie Better Auth)
├── app/
│   ├── (auth)/                   # Area Autentikasi Publik (login <main>+htmlFor, register pasien/nakes, verifikasi-pending)
│   ├── (dashboard)/              # Area Terproteksi Multi-Role (layout terhubung /beranda, loading, error, not-found)
│   │   ├── beranda/              # Server Component Ringkasan Terpadu (tautan "Ikhtisar Sistem")
│   │   ├── pasien/               # Portal Pasien (UR-P01..UR-P12 + KartuCuaca Open-Meteo + Booking/Reschedule Zod + Family Proxy CRUD)
│   │   ├── nakes/                # Stasiun Kerja Dokter DPJP (UR-T01..UR-T10 + /nakes/kunci-digital Ed25519 + Rujukan + Offline Sync)
│   │   ├── staf/                 # Staf Nakes Triase & Admisi (UR-S01..UR-S04 + Verifikasi Tanda Tangan Rujukan)
│   │   └── admin/                # Konsol Admin Regulator (UR-A01..UR-A07 + Registri Kunci Publik e-KYD + SIEM + Kill-Switch)
│   ├── api/                      # 41 Route Handlers: 36 REST API v1 (RFC 9457) + 5 Utilitas/Auth
│   │   ├── v1/                   # 36 thin re-exports -> 60 handler 1-metode-1-berkas di lib/api/handlers/
│   │   ├── auth/[...all]/route.ts# Catch-all Handler Better Auth (rate-limit 5/60s + SIEM logging)
│   │   ├── health/route.ts       # GET /api/health (Docker HEALTHCHECK & latensi PostgreSQL)
│   │   ├── auth/session/route.ts # Alias kompatibilitas -> lib/api/services/session-service.ts (Better Auth)
│   │   ├── sync/outbox/route.ts  # Alias kompatibilitas -> lib/api/services/outbox-sync-service.ts
│   │   └── attachments/route.ts  # Alias kompatibilitas -> lib/api/services/attachments-service.ts
│   ├── layout.tsx                # Root Layout, Montserrat, PwaRegistrar, & Metadata PWA
│   └── page.tsx                  # Landing Page Publik (Header Sesi Terpadu + Quick Demo via demoLoginByRoleServerAction)
├── features/                     # Hybrid Feature-Modular (100% <= 350 LOC)
│   ├── auth/                     # guard.ts (server-only), session/register/kyc/profile/family actions & FamilyMemberManager
│   ├── appointments/             # booking-actions, reschedule-actions (Zod tanggal/jam), workflow-actions, queries, NakesDashboardClient
│   ├── medical-records/          # crypto-service (pure HKDF), addendum-actions/helpers, exam/*, patient-detail/*, queries
│   ├── referrals/                # referral-actions.ts (Siklus surat rujukan lintas faskes PostgreSQL bertanda tangan Ed25519)
│   ├── keys/                     # key-policy, key-dto, signing-service, key-lifecycle-actions, verify-actions, DoctorKeyManagerClient
│   ├── dashboard/                # queries.ts (server-only) & BerandaClient
│   └── admin/                    # monitoring-actions & verification-actions
├── components/
│   ├── KartuCuaca.tsx            # Server Component cuaca Open-Meteo (degradasi anggun + Suspense)
│   ├── TombolKeluar.tsx          # Tombol keluar Server Action Better Auth di header & dasbor
│   ├── clinical/                 # SignatureVerificationBadge (Ed25519), PrintableMedicalResume (Portal A4), DoctorCalendarSchedule, VitalSignsTrendChart
│   ├── shared/                   # RoleNav (border-l-4 + /nakes/kunci-digital + lencana outbox), NetworkStatusBanner, PwaRegistrar
│   └── ui/                       # Icons.tsx (SVG Monokrom), Modal/ConfirmModal (WCAG), ToastBanner, LogoutModal, Skeleton
├── lib/
│   ├── auth.ts & dal.ts          # Konfigurasi Better Auth 1.7.30 (bcryptjs + TTL 4 jam + trustedOrigins) & DAL (ambilSesi/sesiWajib)
│   ├── audit/siem-emitter.ts     # Emitter JSON 1-baris UTC ISO-8601 + redaksi rahasia otomatis
│   ├── otorisasi.ts              # Matriks akses deny-by-default (IZIN, boleh, cakupanItem) tanpa dependensi server
│   ├── actions/                  # Fasad re-export Next.js Server Actions
│   ├── api/                      # server-only: auth.ts, problem.ts, openapi-spec.ts, handlers/* (60 berkas), services/*
│   ├── auth/                     # types.ts (shared), demoConfig.ts, better-auth-session.ts & rateLimit.ts (server-only), auth.ts
│   ├── client/                   # Khusus peramban: session.ts (cache tampilan & syncSessionFromServer)
│   ├── crypto/                   # hex.ts, hkdf.ts, aes.ts, hmac.ts (subtle.verify), signature.ts (Ed25519 + Key Wrapping), index.ts
│   ├── db/                       # prisma-client.ts (CLI/seed), prisma.ts (server-only), mockData.ts (shared types)
│   ├── eksternal/ & layanan/     # cuaca.ts (Open-Meteo), faskes.ts (cache publik), item.ts, & katalog-item.ts
│   ├── server/                   # server-only-noop.ts (alias Vitest)
│   ├── storage/                  # indexedDb.ts (resilio_offline_db: cached_active_patients, outbox, media_blobs)
│   ├── utils/                    # revalidate.ts (helper tunggal safeRevalidate)
│   └── validations/              # Zod v4: clinical, auth, triage, patient (RescheduleAppointmentSchema), api-v1.ts + api/*
├── docker/                       # nginx-unprivileged.conf (TLS 1.3/1.2 + HSTS + UTC JSON log) & ensure-migrations.mjs
├── security/                     # Bukti KKS sec-0.2 & sec-0.3 (tls-check, scan-after, gitleaks.json, backup-restore, detection/, playbooks/, bcp, tabletop)
├── public/                       # manifest.json, icon.svg, & sw.js (PWA Service Worker aktif)
├── prisma/
│   ├── schema.prisma             # Skema Relasional 21 Model & 17 Enum Prisma 7 (Better Auth + DoctorSigningKey + onDelete: Restrict)
│   ├── migrations/               # 8 Migrasi Fisik SQL PostgreSQL (termasuk unify_better_auth & add_ed25519_doctor_signing_keys)
│   ├── fixtures/demo-users.ts    # Data sintetis akun demo khusus CLI/seed (tidak pernah dibundel ke klien)
│   ├── jadikan-admin.ts          # Skrip CLI promosi peran admin terverifikasi
│   └── seed.ts                   # Seeder Idempoten (users/accounts Better Auth + AEAD+HKDF nyata + Ed25519 keys + referrals)
├── tests/                        # 20 Berkas Uji Otomatis Vitest (155/155 skenario lulus)
│   ├── crypto.test.ts            # 11 tes Kriptografi Simetris (AEAD, AAD, Fail-Closed, HKDF, Strict Hex, Web Crypto HMAC, Citra Biner)
│   ├── public-key-crypto.test.ts # 11 tes Ed25519 & Siklus Hidup Kunci (A3-1..A3-6 + B4-1..B4-5)
│   ├── validations.test.ts       # 19 tes Skema Validasi Zod v4 (termasuk 4 skenario reschedule tanggal & jam)
│   ├── access-control.test.ts    # 20 tes Matriks RBAC/BOLA Seimbang (10 Positif vs 10 Negatif)
│   ├── phase4-ui-a11y-devops.test.ts    # 6 tes WCAG 2.1 AA, /login htmlFor+<main>, zero orphan label, <=350 LOC, Tugas 3 hygiene, Docker
│   ├── v035-rest-api-v1.test.ts         # 19 tes Kontrak Core REST API v1 RFC 9457
│   ├── api-v1-phase-b.test.ts           # 8 tes Kontrak REST API v1 Phase B (B-01..B-10, 405, OpenAPI 3.1)
│   ├── api/{cuaca,faskes,faskes-id,akses-item,item-idor}.test.ts & aksi/hapus-item.test.ts # Uji API, cuaca, & anti-IDOR
│   └── transaction, phase1..3, v034, v035-kyd-register-ui tests       # Suite integrasi PostgreSQL lengkap (Better Auth)
└── docs/                         # Dokumentasi Terstruktur Laporan Tugas Besar
    ├── api/openapi.yaml          # Spesifikasi OpenAPI 3.1.0 lengkap (36 Route Handlers /api/v1/*, Redocly 0 error)
    ├── keamanan.md               # Laporan Keamanan PAW Tugas 3 (Better Auth, Matriks Akses, 7 OWASP Top 10:2025, Tabel Uji 4-Kolom)
    ├── audit/                    # Laporan Audit Baseline (v0.2) & Audit Ulang Menyeluruh + Traceability
    ├── standar/                  # Matriks 36 Standar Acuan Internasional & Regulasi Nasional + Justifikasi
    ├── sop/                      # Panduan Simulasi Penggunaan, Diagram Alur & 7 SOP Operasional/Insiden
    ├── perubahan/                # Log Perubahan Terstruktur (Fase 1–4, v0.3.4, KKS v0.3.5, v0.3.6, & Tugas 3 v0.3.8)
    ├── Tugas2/                   # Dokumen Resmi Bukti Penugasan Milestone 2 (PAW, Kriptografi, KKS)
    ├── database.md               # Spesifikasi Basis Data (21 Entitas & 17 Enum, Relasi, CDM, LDM, PDM, DDL & Kamus Data)
    ├── PAW/                      # kebutuhan.md, arsitektur.md, database.md, rest_api_v1.md, & Tugas3/
    ├── KKS/                      # Indeks KKS (README.md), PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md, Security/, Tugas2/, & Tugas3/LaporanTugas3_KKS.md
    └── cryptography/             # CRYPTO_SPEC.md & Tugas3/RANCANGAN_TUGAS3_KRIPTO.md
```

---

## 8. Verifikasi, Pengujian & Petunjuk Menjalankan Aplikasi

### 8.1 Petunjuk Menjalankan Aplikasi Secara Lokal (macOS & Windows)
*(Panduan pengujian & demonstrasi lengkap lintas OS — termasuk setup VM, Docker, Trivy, dan troubleshooting macOS/Windows — tersedia di [`docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md`](docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md)).*

1. **Kloning Repositori**:
   ```bash
   git clone <URL_REPOSITORY>
   cd "Projek Tubes"
   ```
2. **Pasang Dependensi**:
   ```bash
   npm install
   ```
3. **Konfigurasi Environment Database**:
   Salin berkas contoh `.env.example` menjadi `.env` dan sesuaikan URL database PostgreSQL:
   ```bash
   # macOS / Linux / Git Bash / WSL2:
   cp .env.example .env

   # Windows PowerShell:
   Copy-Item .env.example .env

   # Format isi .env: DATABASE_URL="postgresql://<USER>:***@localhost:5432/resilio_health?schema=public"
   ```
4. **Eksekusi Migrasi & Seeder Idempoten Prisma**:
   ```bash
   npx prisma migrate dev
   npx prisma db seed
   ```
5. **Jalankan Server Development**:
   ```bash
   npm run dev
   # Buka http://localhost:3000 pada peramban
   ```

### 8.2 Hasil Verifikasi Kualitas & Panduan Pengujian Mandiri
- **Panduan Uji Mandiri & Git Tag `v0.2`**: Ikuti [`docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md`](docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md) untuk menjalankan migrasi PostgreSQL, full 16 berkas Vitest, `npx @redocly/cli lint docs/api/openapi.yaml`, `npm run build`, re-audit Chrome Lighthouse Accessibility `/login`, serta langkah tagging Git `v0.2`.
- **Dokumentasi Bukti Lengkap 3 Mata Kuliah**:
  - **PAW**: `docs/Tugas2/PAW/LaporanTugas2.md` & `docs/pengujian-milestone2.md` (10 skenario + 4 bukti validasi Zod termasuk reschedule jadwal + aksesibilitas `/login`).
  - **Kriptografi**: `KEPUTUSAN.md`, `docs/cryptography/CRYPTO_SPEC.md`, & `docs/Tugas2/Kriptografi/LaporanTugas2_Kripto.md` (AEAD, IV 96-bit, AAD context binding, strict hex validation, HKDF RFC 5869 konsisten, Web Crypto `crypto.subtle.verify`, 11 uji lulus offline).
  - **KKS**: `docs/KKS/Security/` (Tugas 1 `sec-0.1`), `docs/KKS/Tugas2/LaporanTugas2_KKS.md` & `docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md` (Tugas 2 `sec-0.2`: 20 uji RBAC/BOLA seimbang, Bcrypt riil PostgreSQL, VM Ubuntu 22.04 LTS Lima Lynis `58 -> 75`, Trivy `642 [13 CRITICAL] -> 0`, SBOM CycloneDX 1.7 `237` komponen).
- **Verifikasi Penuh (`v0.3.8` / Siap Tag `v0.3` & `sec-0.3`)**: `npx prisma validate && npx prisma generate` lulus (**21 model & 17 enum**), `npm run lint` (`0` error, `0` warning), `npx tsc --noEmit` (`0` error), `npx @redocly/cli lint docs/api/openapi.yaml` (`0` error), `npm run build` (`60/60` halaman), `npx vitest run` lulus penuh (**20/20 berkas, 155/155 pengujian passed**), serta stack Docker HTTPS (`https://127.0.0.1:8443` TLSv1.3 + HSTS), Gitleaks (`0` leak), & SIEM (`Precision 100%`) terverifikasi.
- **Keamanan Sesi, Rate Limit & Anti-Enumeration**: Cookie sesi bertanda tangan HMAC `better-auth.session_token` (`HttpOnly`, `Secure` di produksi, `SameSite=Lax`, `Max-Age=14400` / 4 jam) dikelola Better Auth `1.7.30` (custom `bcryptjs` `$2b$10$`, `input: false`) pada tabel `sessions`/`accounts` PostgreSQL, dilengkapi *sliding-window rate limiting* (`HTTP 429` + `Retry-After`) dan pesan error login seragam (CWE-204).

### 8.3 Menjalankan & Memverifikasi Stack Docker HTTPS + Hardening KKS (`sec-0.2` & `sec-0.3`)
Sistem memisahkan peran **VM Linux (Host OS Server)** dan **Docker Container (Isolasi Layanan Aplikasi)** sesuai standar CIS Benchmark:
1. **Container `gateway` (Reverse Proxy Non-Root — `nginxinc/nginx-unprivileged:alpine`)**:
   - Berjalan sebagai user non-root `UID 101`, `cap_drop: ALL`, `no-new-privileges:true`, membuka `127.0.0.1:8080` (redirect `301` + `/api/health`) dan **`127.0.0.1:8443` (HTTPS TLS 1.2/1.3 + HSTS)** menuju `http://app:3000`.
2. **Container `app` (Aplikasi Web Next.js `^16.4.6` — `jagamedis:sec-0.3`)**:
   - Dibangun dari `Dockerfile` multi-stage **`node:24-alpine`** (`apk upgrade --no-cache`, `npm prune --omit=dev`, penghapusan CLI `npm`/`yarn`) dengan `USER node` (`UID 1000`), `cap_drop: ALL`, migrasi SQL otomatis (`docker/ensure-migrations.mjs`), `HEALTHCHECK` ke `GET /api/health`, serta **port `3000` TIDAK dipublikasikan (`expose` saja)**.
   - Terverifikasi **Trivy v0.76.2 asli: 0 kerentanan total (`0 CRITICAL`)**, **SBOM CycloneDX 1.7 (`237` komponen)**, dan **Gitleaks `8.30.1` (`0` leak)**.
3. **Container `db` (Basis Data PostgreSQL 17)**:
   - Berjalan non-root `UID 70` (`postgres`), `cap_drop: ALL`, serta **port `5432` TIDAK dipublikasikan ke host (`expose: 5432` di bridge internal `resilio_internal_net`)**.
4. **Virtual Machine `jagamedis-vm` (Ubuntu 22.04 LTS — Lima / Multipass / VMware)**:
   - VM Linux nyata ber-kernel mandiri (`Linux 5.15.0-198-generic`, `PID 1: systemd`) yang diperkeras oleh `scripts/harden-os.sh` tanpa `skip-test`: SSH key-only (`permitrootlogin no`, `passwordauthentication no`), firewall UFW aktif, dan skor **Lynis 3.0.7 asli naik `58 -> 75`** ($\ge 70$).

**Perintah Menjalankan Aplikasi via Docker HTTPS & Memverifikasi Bukti KKS (`sec-0.3`)**:
```bash
# 1. Bangkitkan sertifikat TLS lokal & nyalakan stack 3 container non-root (buka https://127.0.0.1:8443)
./scripts/generate-local-tls.sh
docker compose up -d --build

# 2. Kumpulkan bukti TLS 1.3 + HSTS, scan port, Gitleaks riwayat penuh, & evaluasi SIEM
./scripts/collect-kks-tugas3-evidence.sh

# 3. Jalankan simulasi serangan terkontrol, uji backup-restore, & verifikasi 5 pilar sec-0.2
./security/detection/simulate-attacks.sh
./scripts/backup-restore-test.sh
./scripts/verify-hardening.sh
```
