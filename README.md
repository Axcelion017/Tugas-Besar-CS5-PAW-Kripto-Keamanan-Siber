# JagaMedis — Hospital Information System (HIS)

JagaMedis (sebelumnya Resilio-Health) adalah sistem informasi rekam medis rumah sakit berbasis web yang mengintegrasikan antarmuka responsif dan aksesibel, protokol pengawasan otorisasi *Zero-Trust*, ketahanan *Offline-First* (PWA & IndexedDB), serta perlindungan kerahasiaan dan integritas data klinis *end-to-end* menggunakan Web Crypto API standar W3C.

Repositori ini digunakan secara berkelanjutan sepanjang semester untuk tiga mata kuliah terpadu (status aktual: **`v0.3.7` — Unifikasi Penuh Better Auth `1.7.30` (`feature/changingAuthFramework`), REST API v1 Lengkap, Hardening Kriptografi & KKS**):
1. **Pengembangan Aplikasi Web (PAW)** — Arsitektur *Hybrid Feature-Modular* (`features/`, 42 berkas $\le 350$ LOC), Isolasi Tegas 3-Lapisan Client/Server (`import "server-only"` vs `lib/client/` vs Isomorphic Shared), Server Components (`<Suspense>`), **REST API v1 Lengkap berstandar RFC 9457 & OpenAPI 3.1 (`35` route `/api/v1/*` + `5` utilitas/auth `/api/*` = `40` Route Handlers, `docs/PAW/rest_api_v1.md`)**, Autentikasi & Otorisasi Berlapis Better Auth Terpadu (`lib/auth.ts`, `lib/otorisasi.ts`, `lib/dal.ts`), Validasi Server Zod v4, Offline-First PWA (`manifest.json`, `sw.js`, IndexedDB `resilio_offline_db`), Rujukan Lintas Faskes PostgreSQL (`referrals`), Family Proxy CRUD, & Aksesibilitas WCAG 2.1 AA/AAA
2. **Kriptografi** — Zero-Knowledge Client-Side Encryption (`lib/crypto/hex.ts` Strict Hex Fail-Closed + `HKDF-SHA256` RFC 5869 konsisten tanpa fallback `legacy-aes` + `AES-256-GCM` + `AAD` Context Binding + *Constant-Time* `HMAC-SHA256` via W3C Web Crypto `crypto.subtle.verify`), Enkripsi Citra Biner, & Prinsip *Fail-Closed* Murni (`KEPUTUSAN.md`, `docs/cryptography/CRYPTO_SPEC.md`)
3. **Keamanan Komputasi dan Siber (KKS)** — Next.js 16 `proxy.ts` (`getSessionCookie`), Sesi Persisten PostgreSQL Better Auth (`sessions` + `accounts` + `verifications`, cookie `better-auth.session_token` TTL 4 jam, custom `bcryptjs` `$2b$10$`), Guard `requireSession()`, `requireApiSession()` & `lib/dal.ts`, Zero-Trust BOLA/IDOR Defense, *Rate Limiting* (`HTTP 429` + `Retry-After`), Anti-*Account Enumeration* (`CWE-204`), OWASP Security Headers, Break-Glass IGD, Ekspor SIEM Tamper-Evident SHA-256, & Ransomware Kill-Switch Server-Side (`HTTP 403`/`423`)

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

## 2. Perkembangan Fitur Produk (Milestone 1 `v0.1` ke Milestone 2 `v0.2`)

| Aspek Pengembangan | Milestone 1 (`v0.1`) — Baseline Antarmuka | Milestone 2 (`v0.2`) — Integrasi Server & DB |
| :--- | :--- | :--- |
| **Penyimpanan Data** | Mock memory & `localStorage` statis. | **Database Relasional Fisik PostgreSQL 17** via Prisma ORM 7 (`@prisma/adapter-pg`). |
| **Operasi CRUD** | Mutasi state lokal di peramban. | **Alur End-to-End 4 Peran 100% PostgreSQL**: Seluruh alur Pasien, Staf Triase, Dokter DPJP, dan Konsol Admin bebas *split-brain* `localStorage` dengan transaksi atomik & penegakan Kill-Switch server-side. |
| **Validasi Masukan** | Pengecekan atribut dasar HTML5. | **Pertahanan Berlapis Zod v4**: Validasi tipe data ketat, batas fisiologis tensi, format NIK 16 digit, dan medikolegal di sisi server. |
| **Autentikasi & Sesi** | Variabel state klien. | **Better Auth `1.7.30` Terpadu (`users`, `sessions`, `accounts`, `verifications`) + Cookie HTTP-Only** (`better-auth.session_token`, TTL 4 jam, custom `bcryptjs` `$2b$10$`), Next.js 16 `proxy.ts`, `requireSession(allowedRoles)`, `lib/dal.ts`, & HTTP Security Headers. |
| **Onboarding Pengguna** | Pendaftaran monolitik panjang. | **Progressive Onboarding & Restricted Mode**: Pendaftaran akun cepat, edit data mandiri, dan gembok fitur medis sebelum e-KYC NIK disetujui. |
| **Kedaulatan Portabilitas RME** | Mock transfer izin. | **Digital Medical Passport Tanpa Kertas**: Izin rujukan lintas faskes persisten dengan kontrol *1-Click Revoke*. |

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

## 5. Teknologi yang Digunakan (Tech Stack)

Sistem JagaMedis (`v0.3.7`) dibangun dengan arsitektur teknologi modern yang terbagi ke dalam lapisan antarmuka, backend/basis data, kriptografi, pengujian, serta keamanan infrastruktur:

| Lapisan / Kategori | Teknologi | Versi (`package.json` / Aktual) | Peran & Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router)** | `^16.4.5` | Framework React dengan Server Components, Route Groups (`(auth)`, `(dashboard)`), `proxy.ts`, dan optimasi kompilasi Turbopack (di-patch bebas CVE Trivy). |
| **UI Library & Language** | **React & TypeScript** | `19.2.8` / `^5` | Antarmuka reaktif berbasis komponen modular, React Compiler, Hooks modern, serta pengetikan statis ketat lintas lapisan. |
| **Styling & Design System** | **Tailwind CSS** | `^4` | Utility-first CSS framework (`@tailwindcss/postcss`) untuk tata letak responsif, palet enterprise, dan ikon SVG monokrom tanpa emoji kasual. |
| **Typography** | **Google Fonts Montserrat** | `next/font` | Tipografi geometris bersih berstandar aksesibilitas WCAG 2.1 AA yang dioptimalkan secara lokal tanpa eksternal network request. |
| **Backend & REST API** | **Next.js Server Actions & Route Handlers** | Native (**40** Route Handlers) | Mutasi aman `"use server"` + **35 endpoint REST API v1 (`/api/v1/*`) berstandar RFC 9457 & OpenAPI 3.1** + 5 utilitas/auth (`/api/*` termasuk `/api/auth/[...all]`), disokong `lib/api/services/*` (`server-only`). |
| **Database & ORM** | **PostgreSQL, Prisma ORM & `pg`** | `17.6` / `^7.10.1` / `^8.23.1` | Basis data relasional ACID dengan `@prisma/adapter-pg` dan **20 model + 16 enum** (termasuk `users`, `sessions`, `accounts`, `verifications`, `faskes.pemilik_id`, & `referrals`) berintegritas referensial medikolegal `onDelete: Restrict`. |
| **Data Validation Engine** | **Zod** | `^4.6.7` | Validasi tipe data ketat (*Type-Safe Schema Validation*) di sisi formulir peramban, Server Actions (termasuk reschedule jadwal), dan REST API v1 (`lib/validations/api/*`). |
| **Authentication & Authorization** | **Better Auth (`better-auth`)** | `1.7.30` (`^1.7.30`) | Mesin autentikasi & manajemen sesi terpadu (cookie HTTP-Only bertanda tangan HMAC `better-auth.session_token`, TTL 4 jam NIST SP 800-63B, `input: false`, custom `bcryptjs` hemat RAM) terintegrasi penuh ke `requireSession()`, `requireApiSession()`, & `lib/dal.ts`. |
| **Password Hashing** | **bcryptjs** | `^3.0.3` | Hashing kredensial *slow hash* Bcrypt (`$2b$10$`, 10 salt rounds) digunakan oleh custom password verifier Better Auth di `accounts` & `users`. |
| **Data Visualization** | **Recharts** | `^3.10.1` | Visualisasi grafik tren tanda vital dinamis (Sistolik, Diastolik, Detak Jantung) pada dashboard pasien sesuai Permenkes 24/2022. |
| **Client-Side Cryptography** | **W3C Web Crypto API** | Native Standard | `lib/crypto/hex.ts` (strict hex), `HKDF-SHA256` RFC 5869 konsisten, `AES-256-GCM` (IV 96-bit CSPRNG + AAD), enkripsi citra biner, & `HMAC-SHA256` *constant-time* (`crypto.subtle.verify`). |
| **Offline-First Engine** | **PWA Service Worker, Manifest & IndexedDB** | Web Standard | `public/manifest.json`, Service Worker (`public/sw.js`), IndexedDB (`resilio_offline_db`), dan endpoint REST `POST /api/v1/sync/outbox` ber-verifikasi AEAD+HMAC. |
| **Testing & Linter** | **Vitest & ESLint** | `^5.1.2` / `^9` | **18 berkas uji otomatis (139 skenario lulus)** — mencakup unit kriptografi, validasi Zod, RBAC/BOLA, WCAG/a11y, REST API v1 Core+Phase B, cuaca eksternal, otorisasi berlapis Better Auth + anti-IDOR, plus integrasi PostgreSQL; ESLint 9 (`0` error, `0` warning). |
| **Container, VM & SecOps** | **Docker, Lima (Ubuntu 22.04 LTS), Lynis & Trivy** | `node:24-alpine` / `Lynis 3.0.7` / `Trivy 0.76.2` | 3 container non-root (`gateway` `nginx-unprivileged`, `app` UID 1000, `db` UID 70 tanpa publikasi port `app`/`db`), VM Ubuntu 22.04 LTS nyata (`Lynis 58 -> 75`), pindai **0 CVE**, dan SBOM **CycloneDX 1.7 (237 komponen)**. |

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
│   ├── (auth)/                   # Area Autentikasi Publik (login <main>+htmlFor, masuk/daftar Better Auth, register pasien/nakes, verifikasi-pending)
│   ├── dasbor/                   # Dasbor Otorisasi Berlapis Better Auth (Suspense + sesiWajib + cakupanItem)
│   ├── (dashboard)/              # Area Terproteksi Multi-Role (layout, loading, error, not-found)
│   │   ├── beranda/              # Server Component Ringkasan Terpadu
│   │   ├── pasien/               # Portal Pasien (UR-P01..UR-P12 + Booking/Reschedule Zod + Family Proxy CRUD)
│   │   ├── nakes/                # Stasiun Kerja Dokter DPJP (UR-T01..UR-T10 + Rujukan 100% PostgreSQL + Offline Sync)
│   │   ├── staf/                 # Staf Nakes Triase & Admisi (UR-S01..UR-S04 + Rujukan 100% PostgreSQL)
│   │   └── admin/                # Konsol Admin Regulator (UR-A01..UR-A07 + SIEM + Kill-Switch)
│   ├── api/                      # 40 Route Handlers: 35 REST API v1 (RFC 9457) + 5 Utilitas/Auth
│   │   ├── v1/                   # 35 Route Handlers lengkap (Core + Phase B B-01..B-10 + /cuaca + /faskes/[id]/doctors + /items/[id] + /pengguna)
│   │   ├── auth/[...all]/route.ts# Catch-all Handler Better Auth (sign-in/sign-up/sign-out/get-session)
│   │   ├── health/route.ts       # GET /api/health (Docker HEALTHCHECK & latensi PostgreSQL)
│   │   ├── auth/session/route.ts # Alias kompatibilitas -> lib/api/services/session-service.ts (Better Auth)
│   │   ├── sync/outbox/route.ts  # Alias kompatibilitas -> lib/api/services/outbox-sync-service.ts
│   │   └── attachments/route.ts  # Alias kompatibilitas -> lib/api/services/attachments-service.ts
│   ├── layout.tsx                # Root Layout, Montserrat, PwaRegistrar, & Metadata PWA
│   └── page.tsx                  # Landing Page Publik (Header Sesi Terpadu + Quick Demo via demoLoginByRoleServerAction)
├── features/                     # 42 berkas Hybrid Feature-Modular (100% <= 350 LOC)
│   ├── auth/                     # guard.ts (server-only), session/register/kyc/profile/family actions & FamilyMemberManager
│   ├── appointments/             # booking-actions, reschedule-actions (Zod tanggal/jam), workflow-actions, queries, NakesDashboardClient
│   ├── medical-records/          # crypto-service (pure HKDF), addendum-actions/helpers, exam/*, patient-detail/*, queries
│   ├── referrals/                # referral-actions.ts (Siklus surat rujukan lintas faskes PostgreSQL)
│   ├── dashboard/                # queries.ts (server-only) & BerandaClient
│   └── admin/                    # monitoring-actions & verification-actions
├── components/
│   ├── TombolKeluar.tsx          # Tombol keluar Server Action Better Auth di header & dasbor
│   ├── clinical/                 # PrintableMedicalResume (Portal A4), DoctorCalendarSchedule, VitalSignsTrendChart
│   ├── shared/                   # RoleNav (border-l-4 + lencana outbox dokter), NetworkStatusBanner, PwaRegistrar
│   └── ui/                       # Icons.tsx (SVG Monokrom), Modal/ConfirmModal (WCAG), ToastBanner, LogoutModal, Skeleton
├── lib/
│   ├── auth.ts & dal.ts          # Konfigurasi Better Auth 1.7.30 (bcryptjs + TTL 4 jam) & DAL (ambilSesi/sesiWajib)
│   ├── otorisasi.ts              # Matriks akses deny-by-default (IZIN, boleh, cakupanItem) tanpa dependensi server
│   ├── actions/                  # 10 fasad re-export Next.js Server Actions ("use server")
│   ├── api/                      # server-only: auth.ts, problem.ts, openapi-spec.ts, services/{session,attachments,outbox-sync}-service.ts
│   ├── auth/                     # types.ts (shared), demoConfig.ts, better-auth-session.ts & rateLimit.ts (server-only), auth.ts (barrel)
│   ├── client/                   # Khusus peramban: session.ts (cache tampilan & syncSessionFromServer)
│   ├── crypto/                   # hex.ts (strict Fail-Closed), hkdf.ts, aes.ts, hmac.ts (subtle.verify), index.ts
│   ├── db/                       # prisma-client.ts (CLI/seed), prisma.ts (server-only), mockData.ts (shared types)
│   ├── eksternal/ & layanan/     # cuaca.ts (Open-Meteo), faskes.ts (cache publik), & item.ts (cakupan pemilikId)
│   ├── server/                   # server-only-noop.ts (alias Vitest)
│   ├── storage/                  # indexedDb.ts (resilio_offline_db: cached_active_patients, outbox, media_blobs)
│   ├── utils/                    # revalidate.ts (helper tunggal safeRevalidate)
│   └── validations/              # Zod v4: clinical, auth, triage, patient (RescheduleAppointmentSchema), api-v1.ts + api/*
├── public/                       # manifest.json, icon.svg, & sw.js (PWA Service Worker aktif)
├── prisma/
│   ├── schema.prisma             # Skema Relasional 20 Model & 16 Enum Prisma 7 (Better Auth terpadu + onDelete: Restrict)
│   ├── migrations/               # Riwayat Migrasi Fisik SQL PostgreSQL (termasuk unify_better_auth & referrals)
│   ├── fixtures/demo-users.ts    # Data sintetis akun demo khusus CLI/seed (tidak pernah dibundel ke klien)
│   ├── jadikan-admin.ts          # Skrip CLI promosi peran admin terverifikasi
│   └── seed.ts                   # Seeder Idempoten Berbasis Upsert (users + accounts Better Auth + enkripsi AEAD+HKDF nyata)
├── tests/                        # 18 Berkas Uji Otomatis Vitest (139/139 skenario lulus)
│   ├── crypto.test.ts            # 11 tes Kriptografi (AEAD, AAD, Fail-Closed, HKDF, Strict Hex, Web Crypto HMAC, Citra Biner)
│   ├── validations.test.ts       # 19 tes Skema Validasi Zod v4 (termasuk 4 skenario reschedule tanggal & jam)
│   ├── access-control.test.ts    # 20 tes Matriks RBAC/BOLA Seimbang (10 Positif vs 10 Negatif)
│   ├── phase4-ui-a11y-devops.test.ts    # 5 tes WCAG 2.1 AA, /login htmlFor+<main>, zero orphan label, <=350 LOC, Docker
│   ├── v035-rest-api-v1.test.ts         # 19 tes Kontrak Core REST API v1 RFC 9457
│   ├── api-v1-phase-b.test.ts           # 8 tes Kontrak REST API v1 Phase B (B-01..B-10, 405, OpenAPI 3.1)
│   ├── api/{cuaca,faskes,faskes-id,akses-item}.test.ts & aksi/hapus-item.test.ts # Uji API Faskes, cuaca, & anti-IDOR Modul 10
│   └── transaction, phase1..3, v034, v035-kyd-register-ui tests       # Suite integrasi PostgreSQL lengkap (Better Auth)
└── docs/                         # Dokumentasi Terstruktur Laporan Tugas Besar
    ├── PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md  # Panduan uji mandiri lokal (DB/Vitest/Lighthouse/curl) & Git Tag v0.2
    ├── api/openapi.yaml          # Spesifikasi OpenAPI 3.1.0 lengkap (35 Route Handlers /api/v1/*)
    ├── audit/                    # Laporan Audit Baseline (v0.2) & Audit Ulang Menyeluruh + Traceability
    ├── standar/                  # Matriks 36 Standar Acuan Internasional & Regulasi Nasional + Justifikasi
    ├── sop/                      # Panduan Simulasi Penggunaan, Diagram Alur & 7 SOP Operasional/Insiden
    ├── perubahan/                # Log Perubahan Terstruktur (Fase 1–4, v0.3.4, KKS v0.3.5, & Perombakan v0.3.6)
    ├── Tugas2/                   # Dokumen Resmi Bukti Penugasan 3 Mata Kuliah (PAW, Kriptografi, KKS)
    ├── database.md               # Spesifikasi Basis Data (20 Entitas & 16 Enum, Relasi, CDM, LDM, PDM, DDL & Kamus Data)
    ├── PAW/                      # kebutuhan.md, arsitektur.md, database.md & rest_api_v1.md
    ├── KKS/                      # Indeks KKS (README.md), PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md, Security/, & Tugas2/
    └── cryptography/             # CRYPTO_SPEC.md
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
- **Verifikasi Penuh (`v0.3.7` — Unified Better Auth)**: `npx prisma validate && npx prisma generate` lulus (**20 model & 16 enum**), `npm run lint` (`0` error, `0` warning), `npx tsc --noEmit` (`0` error), dan `npx vitest run` lulus penuh (**18/18 berkas, 139/139 pengujian passed**).
- **Keamanan Sesi, Rate Limit & Anti-Enumeration**: Cookie sesi bertanda tangan HMAC `better-auth.session_token` (`HttpOnly`, `Secure` di produksi, `SameSite=Lax`, `Max-Age=14400` / 4 jam) dikelola Better Auth `1.7.30` (custom `bcryptjs` `$2b$10$`, `input: false`) pada tabel `sessions`/`accounts` PostgreSQL, dilengkapi *sliding-window rate limiting* (`HTTP 429` + `Retry-After`) dan pesan error login seragam (CWE-204).

### 8.3 Penggunaan Container, Virtual Machine (VM), dan Verifikasi KKS (`v0.3.5`)
Sistem memisahkan peran **VM Linux (Host OS Server)** dan **Docker Container (Isolasi Layanan Aplikasi)** sesuai standar CIS Benchmark:
1. **Container `gateway` (Reverse Proxy Non-Root — `nginxinc/nginx-unprivileged:alpine`)**:
   - Berjalan sebagai user non-root `UID 101`, `cap_drop: ALL`, `no-new-privileges:true`, menjadi satu-satunya pintu masuk loopback lokal `127.0.0.1:8080` menuju `http://app:3000`.
2. **Container `app` (Aplikasi Web Next.js `^16.4.5` — `jagamedis:sec-0.2`)**:
   - Dibangun dari `Dockerfile` multi-stage **`node:24-alpine`** (`apk upgrade --no-cache`, `npm prune --omit=dev`, penghapusan CLI `npm`/`yarn`) dengan `USER node` (`UID 1000`), `cap_drop: ALL`, `HEALTHCHECK` ke `GET /api/health`, serta **port `3000` TIDAK dipublikasikan (`expose` saja)**.
   - Terverifikasi **Trivy v0.76.2 asli: 0 kerentanan total (`0 CRITICAL`)** dan **SBOM CycloneDX 1.7 asli (`237` komponen)**.
3. **Container `db` (Basis Data PostgreSQL 17)**:
   - Berjalan non-root `UID 70` (`postgres`), `cap_drop: ALL`, serta **port `5432` TIDAK dipublikasikan ke host (`expose: 5432` di bridge internal `resilio_internal_net`)**.
4. **Virtual Machine `jagamedis-vm` (Ubuntu 22.04 LTS — Lima / Multipass / VMware)**:
   - VM Linux nyata ber-kernel mandiri (`Linux 5.15.0-198-generic`, `PID 1: systemd`) yang diperkeras oleh `scripts/harden-os.sh` tanpa `skip-test`: SSH key-only (`permitrootlogin no`, `passwordauthentication no`), firewall UFW aktif, dan skor **Lynis 3.0.7 asli naik `58 -> 75`** ($\ge 70$).

**Perintah Menjalankan & Memverifikasi Hardening (macOS & Windows)**:
```bash
# 1. Membuat & memperkeras VM Ubuntu 22.04 LTS (macOS via Lima; panduan Windows tersedia di PANDUAN_UJI_DAN_DEMO.md)
./scripts/setup-vm.sh

# 2. Menjalankan verifikasi mandiri 5 pilar Tugas 2 KKS (otomatis deteksi Lima / Multipass / Linux-WSL2)
./scripts/verify-hardening.sh

# 3. Demonstrasi SSH Key-Only & Root Login Disabled pada VM Ubuntu 22.04 LTS nyata
limactl shell jagamedis-vm sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'

# 4. Demonstrasi Skor Audit Keamanan Lynis pada VM (Index >= 70)
limactl shell jagamedis-vm sudo lynis audit system --quick
```
