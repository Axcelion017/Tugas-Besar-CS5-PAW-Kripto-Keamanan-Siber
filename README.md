# JagaMedis — Hospital Information System (HIS)

JagaMedis (sebelumnya Resilio-Health) adalah sistem informasi rekam medis rumah sakit berbasis web yang mengintegrasikan antarmuka responsif dan aksesibel, protokol pengawasan otorisasi *Zero-Trust*, ketahanan *Offline-First* (PWA & IndexedDB), serta perlindungan kerahasiaan dan integritas data klinis *end-to-end* menggunakan Web Crypto API standar W3C.

Repositori ini digunakan secara berkelanjutan sepanjang semester untuk tiga mata kuliah terpadu (status aktual: **`v0.3.5` — transisi Milestone `v0.2` $\rightarrow$ `v0.3`**):
1. **Pengembangan Aplikasi Web (PAW)** — Arsitektur *Hybrid Feature-Modular* (`features/`), Server Components (`<Suspense>`), **REST API v1 berstandar RFC 9457 (`17` route `/api/v1/*` + `4` utilitas `/api/*`, `docs/PAW/rest_api_v1.md`)**, Offline-First PWA (`manifest.json`, `sw.js`, IndexedDB `resilio_offline_db`), Family Proxy CRUD, & Aksesibilitas WCAG 2.1 AA/AAA
2. **Kriptografi** — Zero-Knowledge Client-Side Encryption (`HKDF` RFC 5869 + `AES-256-GCM` + `AAD` Context Binding + *Constant-Time* `HMAC-SHA256` `crypto.subtle.verify`), Enkripsi Citra Biner, & Prinsip *Fail-Closed* Murni
3. **Keamanan Komputasi dan Siber (KKS)** — Next.js 16 `proxy.ts`, Sesi Persisten PostgreSQL (`sessions`), Guard `requireSession()` & `requireApiSession()`, Zero-Trust BOLA/IDOR Defense, *Rate Limiting* (`HTTP 429`), Anti-*Account Enumeration* (`CWE-204`), OWASP Security Headers, Break-Glass IGD, & Ransomware Kill-Switch Server-Side (`HTTP 403`/`423`)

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
| **Autentikasi & Sesi** | Variabel state klien. | **Sesi Persisten PostgreSQL (`sessions`) + Cookie HTTP-Only** (`resilio_session_token`), Next.js 16 `proxy.ts`, `requireSession(allowedRoles)`, 100% `bcrypt.compare`, & HTTP Security Headers. |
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

## 4. Spesifikasi Kriptografi Produk

| Komponen | Spesifikasi Teknis | Standar Acuan | Fungsi Keamanan |
| :--- | :--- | :--- | :--- |
| **Kerahasiaan (Confidentiality)** | AES-256-GCM | NIST SP 800-38D | Enkripsi simetris data klinis SOAP & Citra Medis menggunakan kunci 256-bit unik pasien |
| **Inisialisasi Keacakan (IV)** | 96-bit CSPRNG Nonce | W3C Web Crypto | `crypto.getRandomValues()` 12 bytes unik per rekam medis (Mencegah IV Reuse) |
| **Context Binding (AAD)** | Additional Authenticated Data | NIST SP 800-38D | Mengikat identitas pasien & faskes ke ciphertext; mencegah manipulasi / transfer antar pasien |
| **Keutuhan Data (Integrity)** | HMAC-SHA256 (*Constant-Time*) | RFC 2104 / NIST SP 800-107 | Verifikasi `crypto.subtle.verify` anti-timing attack (CWE-208); tolak dekripsi jika 1 bit berubah (*Fail-Closed* murni + log `HMAC_MISMATCH`) |
| **Pemisahan Kunci (Key Separation)** | HKDF (SHA-256) | RFC 5869 | Menurunkan sub-kunci independen (kunci enkripsi vs kunci MAC) dari satu Master Key pasien |
| **Penyimpanan Kredensial** | Bcrypt (Salt Rounds = 10) | OWASP Password Storage | Slow hashing memori-keras pada tabel `users` PostgreSQL mencegah serangan brute force |
| **Penyimpanan (Storage)** | Zero-Knowledge Store | UU PDP No. 27/2022 | Server dan Admin basis data hanya menyimpan opaque ciphertext |

---

## 5. Teknologi yang Digunakan (Tech Stack)

Sistem JagaMedis (`v0.3.5`) dibangun dengan arsitektur teknologi modern yang terbagi ke dalam lapisan antarmuka, backend/basis data, kriptografi, pengujian, serta keamanan infrastruktur:

| Lapisan / Kategori | Teknologi | Versi (`package.json` / Aktual) | Peran & Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router)** | `^16.4.5` | Framework React dengan Server Components, Route Groups (`(auth)`, `(dashboard)`), `proxy.ts`, dan optimasi kompilasi Turbopack (di-patch bebas CVE Trivy). |
| **UI Library & Language** | **React & TypeScript** | `19.2.8` / `^5` | Antarmuka reaktif berbasis komponen modular, React Compiler, Hooks modern, serta pengetikan statis ketat lintas lapisan. |
| **Styling & Design System** | **Tailwind CSS** | `^4` | Utility-first CSS framework (`@tailwindcss/postcss`) untuk tata letak responsif, palet enterprise, dan ikon SVG monokrom tanpa emoji kasual. |
| **Typography** | **Google Fonts Montserrat** | `next/font` | Tipografi geometris bersih berstandar aksesibilitas WCAG 2.1 AA yang dioptimalkan secara lokal tanpa eksternal network request. |
| **Backend & REST API** | **Next.js Server Actions & Route Handlers** | Native (`21` Route Handlers) | Mutasi aman `"use server"` + **17 endpoint REST API v1 (`/api/v1/*`) berstandar RFC 9457** & 4 utilitas (`/api/*`). |
| **Database & ORM** | **PostgreSQL, Prisma ORM & `pg`** | `17.6` / `^7.10.1` / `^8.23.1` | Basis data relasional ACID dengan `@prisma/adapter-pg` dan 17 model + 14 enum berintegritas referensial medikolegal `onDelete: Restrict`. |
| **Data Validation Engine** | **Zod** | `^4.6.7` | Validasi tipe data ketat (*Type-Safe Schema Validation*) di sisi formulir peramban, Server Actions, dan REST API v1 (*Defense-in-Depth*). |
| **Password Hashing** | **bcryptjs** | `^3.0.3` | Hashing kredensial *slow hash* Bcrypt (`$2b$10$`, 10 salt rounds) untuk autentikasi anti-*brute force* di tabel `users`. |
| **Data Visualization** | **Recharts** | `^3.10.1` | Visualisasi grafik tren tanda vital dinamis (Sistolik, Diastolik, Detak Jantung) pada dashboard pasien sesuai Permenkes 24/2022. |
| **Client-Side Cryptography** | **W3C Web Crypto API** | Native Standard | Enkripsi simetris AES-256-GCM (kunci 256-bit unik pasien, CSPRNG IV 96-bit, AAD), HKDF RFC 5869, enkripsi citra biner, dan HMAC-SHA256 *constant-time* langsung di peramban (*Zero-Knowledge*). |
| **Offline-First Engine** | **PWA Service Worker, Manifest & IndexedDB** | Web Standard | `public/manifest.json`, Service Worker (`public/sw.js`), IndexedDB (`resilio_offline_db`), dan endpoint REST `POST /api/sync/outbox` ber-verifikasi AEAD+HMAC. |
| **Testing & Linter** | **Vitest & ESLint** | `^5.0.4` (`npx`) / `^9` | **11 berkas uji otomatis (90 skenario)**: kriptografi AEAD/HKDF, validasi Zod, 20 uji RBAC/BOLA seimbang, transaksi `RESTRICT`, *Quality Gates* Fase 1–4, `v0.3.4`, e-KYD, & REST API v1 RFC 9457; ESLint 9 (`0` error, `0` warning). |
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

## 7. Struktur Direktori Repositori

```text
.
├── proxy.ts                      # Next.js 16 Network Boundary Route Guard (Cookie HttpOnly)
├── app/
│   ├── (auth)/                   # Area Autentikasi Publik (login, register pasien/nakes, verifikasi-pending)
│   ├── (dashboard)/              # Area Terproteksi Multi-Role (layout, loading, error, not-found)
│   │   ├── beranda/              # Server Component Ringkasan Terpadu
│   │   ├── pasien/               # 8 Rute Portal Pasien (UR-P01 s.d. UR-P12 + Profil & Family Proxy CRUD)
│   │   ├── nakes/                # 7 Rute Stasiun Kerja Dokter DPJP (UR-T01 s.d. UR-T10 + Jadwal + Periksa)
│   │   ├── staf/                 # 4 Rute Staf Nakes Triase & Admisi (UR-S01 s.d. UR-S04)
│   │   └── admin/                # 6 Rute Konsol Admin Regulator (UR-A01 s.d. UR-A07)
│   ├── api/                      # 21 Route Handlers: 17 REST API v1 (RFC 9457) + 4 Utilitas
│   │   ├── v1/                   # 17 Route Handlers (/faskes, /appointments, /medical-records, /access-grants, /patients/me/family-members, /trouble-tickets)
│   │   ├── health/route.ts       # GET /api/health (Docker HEALTHCHECK & latensi PostgreSQL)
│   │   ├── auth/session/route.ts # GET/POST/DELETE /api/auth/session (Bcrypt, Rate Limit 429, Anti-Enumeration)
│   │   ├── sync/outbox/route.ts  # POST /api/sync/outbox (PWA IndexedDB Sync + AEAD/HMAC + Kill-Switch 423)
│   │   └── attachments/route.ts  # GET/POST /api/attachments (Citra Medis Terenkripsi Anti-BOLA 403)
│   ├── layout.tsx                # Root Layout, Montserrat, PwaRegistrar, & Metadata PWA
│   └── page.tsx                  # Landing Page Publik (Quick Demo dikendalikan NEXT_PUBLIC_ENABLE_DEMO_LOGIN)
├── features/                     # Arsitektur Hybrid Feature-Modular (<= 350 baris per modul inti)
│   ├── auth/                     # guard.ts (requireSession), session/register/kyc/profile/family actions & FamilyMemberManager
│   ├── appointments/             # booking, workflow, dpjp actions, queries, & NakesDashboardClient
│   ├── medical-records/          # crypto-service, prescription-parser, exam/*, patient-detail/*, queries, & PasienDashboardClient
│   ├── dashboard/                # queries.ts & BerandaClient
│   └── admin/                    # SIEM, verifikasi KYC/KYD, master faskes, & incident actions
├── components/
│   ├── clinical/                 # PrintableMedicalResume (Portal A4), DoctorCalendarSchedule, VitalSignsTrendChart
│   ├── shared/                   # RoleNav (border-l-4 + lencana outbox dokter), NetworkStatusBanner, PwaRegistrar
│   └── ui/                       # Icons.tsx (SVG Monokrom), Modal/ConfirmModal (WCAG), ToastBanner, LogoutModal, Skeleton
├── lib/
│   ├── actions/                  # Fasad kompatibilitas Next.js Server Actions ("use server")
│   ├── auth/                     # auth.ts, sessionStore.ts (PostgreSQL), rateLimit.ts (429/CWE-204), demoConfig.ts
│   ├── crypto/                   # aes.ts (AES-256-GCM + Biner HKDF), hmac.ts (constant-time verify), hkdf.ts (RFC 5869)
│   ├── db/                       # prisma.ts (PostgreSQL Pool Adapter) & mockData.ts (Tipe Data)
│   ├── storage/                  # indexedDb.ts (resilio_offline_db: cached_active_patients, outbox, media_blobs)
│   ├── utils/                    # revalidate.ts (helper tunggal safeRevalidate)
│   └── validations/              # Skema Validasi Tipe Aman Zod v4 (clinical, auth, triage, patient)
├── public/                       # manifest.json, icon.svg, & sw.js (PWA Service Worker aktif)
├── prisma/
│   ├── schema.prisma             # Skema Relasional 17 Model & 14 Enum Prisma 7 (onDelete: Restrict)
│   ├── migrations/               # Riwayat Migrasi Fisik SQL PostgreSQL (termasuk tabel sessions)
│   └── seed.ts                   # Seeder Idempoten Berbasis Upsert (enkripsi AEAD+HKDF nyata & jadwal sinkron WIB)
├── tests/                        # 11 Berkas Uji Otomatis Vitest — 90 Skenario
│   ├── crypto.test.ts            # 8 tes Kriptografi (AEAD, AAD, Fail-Closed, HKDF, Citra Biner)
│   ├── access-control.test.ts    # 20 tes Matriks RBAC/BOLA Seimbang (10 Positif vs 10 Negatif)
│   ├── validations.test.ts       # 15 tes Skema Validasi Zod v4
│   ├── transaction.test.ts       # 2 tes Integritas Referensial RESTRICT & Rollback Atomik
│   ├── phase1-security-crypto.test.ts   # 7 tes Quality Gates Fase 1 (Auth, BOLA, PIN, AEAD, Headers)
│   ├── phase2-end-to-end.test.ts        # 4 tes Quality Gates Fase 2 (Alur 4 Peran 100% DB & Kill-Switch)
│   ├── phase3-architecture-pwa.test.ts  # 4 tes Quality Gates Fase 3 (REST API, PWA, Deduplikasi, Jadwal)
│   ├── phase4-ui-a11y-devops.test.ts    # 4 tes Quality Gates Fase 4 (WCAG 2.1 AA, Print Isolation, Docker)
│   ├── v034-auth-hardening-ux.test.ts   # 4 tes Quality Gates v0.3.4 (Rate Limit 429, Anti-Enumeration, Modularity)
│   ├── v035-kyd-register-ui.test.ts     # 3 tes Registrasi Nakes e-KYD & Higiene UI v0.3.5
│   └── v035-rest-api-v1.test.ts         # 19 tes Kontrak REST API v1 RFC 9457 (v0.3.5)
└── docs/                         # Dokumentasi Terstruktur Laporan Tugas Besar
    ├── audit/                    # Laporan Audit Baseline (v0.2) & Audit Ulang Menyeluruh + Traceability (v0.3.4)
    ├── standar/                  # Matriks 36 Standar Acuan Internasional & Regulasi Nasional + Justifikasi
    ├── sop/                      # Panduan Simulasi Penggunaan, Diagram Alur & 7 SOP Operasional/Insiden
    ├── perubahan/                # Log Perubahan Terstruktur (Fase 1–4, v0.3.4, & Fiksasi KKS v0.3.5)
    ├── Tugas2/                   # Dokumen Resmi Bukti Penugasan 3 Mata Kuliah
    │   ├── PAW/LaporanTugas2.md  # Laporan Milestone 2 PAW (CRUD, Zod, DB, Pengujian, Screenshot)
    │   ├── Kriptografi/          # Laporan Tugas 2 Kripto (AEAD, Parameter, Fail-Closed, Demo)
    │   └── KKS/                  # Laporan Tugas 2 KKS (Matriks RBAC, Lynis, Image Scan, SBOM)
    ├── database.md               # Spesifikasi Basis Data (17 Entitas, Relasi, CDM, LDM, PDM, DDL & Kamus Data)
    ├── PAW/                      # kebutuhan.md, arsitektur.md, database.md & rest_api_v1.md
    ├── KKS/                      # Indeks KKS (README.md), PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md, Security/ (Tugas 1), & Tugas2/ (Laporan & Demo)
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

### 8.2 Hasil Verifikasi Kualitas
- **Dokumentasi Bukti Lengkap 3 Mata Kuliah**:
  - **PAW**: `docs/Tugas2/PAW/LaporanTugas2.md` & `docs/pengujian-milestone2.md` (10 skenario pengujian 100% lulus).
  - **Kriptografi**: `docs/Tugas2/Kriptografi/LaporanTugas2_Kripto.md` (AEAD, IV 96-bit, AAD context binding, HKDF RFC 5869, 7 uji lulus).
  - **KKS**: `docs/KKS/Security/` (Tugas 1 `sec-0.1`), `docs/KKS/Tugas2/LaporanTugas2_KKS.md` & `docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md` (Tugas 2 `sec-0.2`: 20 uji RBAC/BOLA seimbang, Bcrypt riil PostgreSQL, VM Ubuntu 22.04 LTS Lima Lynis `58 -> 75`, Trivy `642 [13 CRITICAL] -> 0`, SBOM CycloneDX 1.7 `237` komponen).
- **Kompilasi Antarmuka**: Seluruh **53 rute Next.js + `ƒ Proxy (Middleware)`** terkompilasi bersih tanpa galat TypeScript (`npx tsc --noEmit && npm run build`).
- **Pengujian Otomatis**: Sebanyak **90 skenario uji otomatis** pada **11 berkas Vitest** (`8` kriptografi AEAD/HMAC/HKDF/Biner + `20` RBAC/BOLA seimbang + `15` validasi Zod v4 + `2` transaksi/rollback + `7` Fase 1 + `4` Fase 2 + `4` Fase 3 + `4` Fase 4 + `4` `v0.3.4` + `3` e-KYD `v0.3.5` + `19` REST API v1 RFC 9457) melalui `npx vitest run`.
- **Analisis Kualitas Kode**: Lolos analisis statis ESLint 9 dengan 0 error dan 0 warning (`npm run lint`).
- **Keamanan Sesi, Rate Limit & Anti-Enumeration**: Cookie sesi `resilio_session_token` (`HttpOnly`, `Secure` di produksi, `SameSite=Lax`, `Max-Age=14400`) tersimpan persisten di tabel `sessions` PostgreSQL, dilengkapi *sliding-window rate limiting* (`HTTP 429`) dan pesan error login seragam (CWE-204).
- **Integrasi Basis Data PostgreSQL & Prisma 7**: Migrasi fisik **17 model relasional & 14 enum** (`onDelete: Restrict`) dan seeder idempoten (`npx prisma db seed`) terverifikasi sukses mengisi basis data PostgreSQL lokal `resilio_health`.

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
