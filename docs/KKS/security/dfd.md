# Data Flow Diagram (DFD) & Batas Kepercayaan — JagaMedis

> **Metadata Dokumen**
> - **Produk**: **JagaMedis** (sebelumnya Resilio-Health) — Cryptographic Offline-First HIS & RME (`v0.3.5`)
> - **Mata Kuliah & Penugasan**: Keamanan dan Komputasi Siber (KKS) — Tugas 1 (Sub-CPMK 1, Penanda `sec-0.1`)
> - **Standar Acuan**:
>   - **Shostack, A. (2014). *Threat Modeling: Designing for Security*. Wiley** & **Microsoft SDL Threat Modeling** (notasi 4 elemen DFD: *External Entity*, *Process*, *Data Store*, *Data Flow*, serta *Trust Boundaries*)
>   - **OWASP Threat Modeling Cheat Sheet** (demarkasi zona klien, jaringan API, reverse proxy gateway, runtime server, dan basis data)
>   - **NIST SP 800-154** — *Guide to Data-Centric System Threat Modeling* (pelacakan aset data sensitif *in-use*, *in-transit*, dan *at-rest*)
> - **Dokumen Terkait**: [asset-inventory.md](./asset-inventory.md) | [threat-model.md](./threat-model.md) | [risk-register.md](./risk-register.md) | [keamanan.md](./keamanan.md)

---

## 1. Katalog Elemen Diagram Alir Data (Ber-ID Lengkap)

### 1.1 Entitas Eksternal (*External Entities* — `EXT-01` s.d. `EXT-04`)

| ID Elemen | Nama Entitas | Deskripsi Peran & Permukaan Interaksi pada Produk Berjalan |
| :--- | :--- | :--- |
| **EXT-01** | **Pasien / Wali Keluarga (*Patient*)** | Pemilik sah data RME yang mendaftar e-KYC NIK/KTP, mengelola profil tanggungan (*Family Proxy*), mencari faskes, memesan jadwal & menunjukkan PIN 6-digit, mencabut izin akses (*1-Click Revoke*), membaca kotak masuk audit (batch 5 pesan), serta mendekripsi RME & citra medis pribadi di peramban. |
| **EXT-02** | **Dokter DPJP (*Physician in Charge*)** | Tenaga medis berlisensi STR/SIP aktif yang mendaftar via e-KYD PostgreSQL, mengakses antrean harian, melakukan pemeriksaan 5-tab SOAP & ICD-10, mengunggah citra radiologi terenkripsi, menerbitkan Addendum medikolegal, bekerja luring (*Offline-First*), serta mengeksekusi protokol darurat *Break-Glass* di IGD. |
| **EXT-03** | **Admin Regulator Kemenkes (*Regulator*)** | Pengawas sistem yang memverifikasi berkas visual e-KYC (KTP/swafoto) & e-KYD (STR/SIP), mengelola master faskes, memantau *SIEM Live Security Feed* (paginasi 10 baris/halaman, lompat halaman, filter tanggal-waktu), menyelesaikan tiket kendala, dan mengaktifkan saklar darurat *Ransomware Kill-Switch* (`QUARANTINED`). |
| **EXT-04** | **Staf Nakes Faskes (*Nurse Triage & Admission*)** | Petugas loket dan perawat faskes yang memproses *check-in* pasien booking/walk-in, menginput tanda vital triase (Hijau/Kuning/Merah), memvalidasi 6-digit PIN pasien untuk penugasan DPJP, dan mengelola administrasi rujukan antar faskes. |

### 1.2 Proses Komputasi Klien — Browser PWA Runtime (`PRC-03`, `PRC-04`, `PRC-05`, `PRC-07`, `PRC-09`)

| ID Elemen | Nama Proses | Zona Eksekusi | Deskripsi Operasi & Modul Kode Aktual |
| :--- | :--- | :--- | :--- |
| **PRC-03** | **Client AEAD & HMAC Clinical Crypto Engine** | Browser PWA Klien | Menurunkan sub-kunci `encKey`/`macKey` via `HKDF-SHA256` (`lib/crypto/hkdf.ts`), membangkitkan IV 96-bit CSPRNG, mengenkripsi payload SOAP/Addendum dengan `AES-256-GCM` + `AAD` (`PATIENT:id\|RECORD:id\|V:v`), dan membuat tag `HMAC-SHA256` (`features/medical-records/crypto-service.ts`). |
| **PRC-04** | **Client Constant-Time HMAC Verifier & Decryptor** | Browser PWA Klien | Memverifikasi integritas ciphertext dalam waktu konstan via `crypto.subtle.verify` (anti-CWE-208) berprinsip *Fail-Closed* sebelum mendekripsi teks SOAP dan citra diagnostik di peramban Pasien/DPJP (`lib/crypto/hmac.ts`, `lib/crypto/aes.ts`). |
| **PRC-05** | **PWA Service Worker & IndexedDB Outbox Manager** | Browser PWA Klien | Mengintersepsi aset & status konektivitas melalui `public/sw.js`, menyimpan antrean ciphertext RME & citra biner ke IndexedDB `resilio_offline_db` saat luring (`lib/storage/indexedDb.ts`), dan menyinkronkannya ke `POST /api/sync/outbox` saat daring. |
| **PRC-07** | **Client-Side HTML5 Canvas Auto-Watermarking** | Browser PWA Klien | Membubuhkan teks watermark transparan permanen (*"HANYA UNTUK VERIFIKASI JAGAMEDIS / RESILIO-HEALTH"*) pada foto KTP dan swafoto di kanvas peramban sebelum berkas menembus `TB-3` (`app/(auth)/register/pasien/page.tsx`). |
| **PRC-09** | **Binary Medical Image AEAD Encryption Engine** | Browser PWA Klien | Mengonversi berkas radiologi (Rontgen, USG, Lab, EKG) menjadi `ArrayBuffer`, mengenkripsi biner dengan `AES-256-GCM` + sub-kunci `HKDF` + digest `HMAC-SHA256` (`encryptBinaryAttachment` / `decryptBinaryAttachment` di `lib/crypto/aes.ts`). |

### 1.3 Proses Komputasi Server — Container `gateway` + `app` Next.js 16 (`PRC-01`, `PRC-02`, `PRC-06`, `PRC-08`, `PRC-10`)

| ID Elemen | Nama Proses | Zona Eksekusi | Deskripsi Operasi & Modul Kode Aktual |
| :--- | :--- | :--- | :--- |
| **PRC-01** | **e-KYC & e-KYD Identity Verification Service** | Container `app` (Next.js 16) | Memproses pendaftaran pasien (`PENDING`) dan dokter (`PENDING` + `doctors.is_active = false`) secara atomik di PostgreSQL (`features/auth/register-actions.ts`), serta mengeksekusi persetujuan/penolakan visual Admin Kemenkes (`features/admin/verification-actions.ts`). |
| **PRC-02** | **Reverse Proxy Gateway, Auth Guard, Zod v4 & Anti-BOLA Gatekeeper** | Container `gateway` (`nginx-unprivileged`) + `app` (`proxy.ts` & API) | Meneruskan trafik HTTP terkontrol dari `gateway` ke `app:3000` (port `app` tidak dipublikasikan langsung), menjaga rute via `proxy.ts`, menegakkan `requireSession()` & `requireApiSession()` (`features/auth/guard.ts`, `lib/api/auth.ts`), memvalidasi payload via `Zod v4`, dan mengotorisasi 17 Route Handlers `/api/v1/*` (RFC 9457) + 4 `/api/*`. |
| **PRC-06** | **SIEM Audit Logger & Faskes Ransomware Kill-Switch Engine** | Container `app` (Next.js 16) | Mencatat peristiwa keamanan (`IDOR_BLOCKED`, `HMAC_MISMATCH`, `BREAK_GLASS_ACCESS`, `REVOKE_CONSENT`, `QUARANTINE_FASKES`) ke `security_audit_logs` (`features/admin/monitoring-actions.ts`, `lib/actions/audit.ts`) dan memblokir transaksi faskes berstatus `QUARANTINED` (`/api/v1/faskes/[id]/quarantine`). |
| **PRC-08** | **Triage Admission, 6-Digit PIN Verifier & DPJP Encounter Issuer** | Container `app` (Next.js 16) | Mengelola *check-in*, pencatatan `triage_assessments` (Hijau/Kuning/Merah), verifikasi persis 6-digit PIN persetujuan pasien tanpa bypass kosong, dan penerbitan `active_encounters` DPJP (`features/appointments/*`, `/api/v1/appointments/[id]/*`). |
| **PRC-10** | **Unified Better Auth Session, Bcrypt Verifier & Sliding-Window Rate Limiter** | Container `app` (Next.js 16) | Memverifikasi kata sandi via custom `bcryptjs` (`$2b$10$`) pada `lib/auth.ts` + *dummy compare* anti-enumerasi (`CWE-204`), menerapkan pembatasan laju 10 percobaan/menit (`HTTP 429` di `lib/auth/rateLimit.ts`), menerbitkan cookie `HttpOnly` bertanda tangan HMAC `better-auth.session_token` (TTL 4 jam), dan menyimpan state sesi persisten di PostgreSQL `sessions`/`accounts` (`lib/auth/better-auth-session.ts`, `/api/auth/[...all]`, `/api/v1/auth/session`). |

### 1.4 Penyimpanan Data (*Data Stores* — `DS-01` s.d. `DS-05`, Sesuai 17 Model `prisma/schema.prisma`)

| ID Elemen | Nama Penyimpanan & Tabel Aktual | Media & Zona | Aset Terkait | Klasifikasi & Status Proteksi Kriptografi |
| :--- | :--- | :--- | :--- | :--- |
| **DS-01** | `medical_records` & `medical_images` | PostgreSQL 17 (`db` container, UID `70`) | `AST-01`, `AST-09`, `AST-12` | **Sangat Rahasia `[CRYPTO: AES-256-GCM + AAD + HMAC-SHA256]`**<br>Hanya menyimpan *opaque ciphertext* (`encrypted_payload`, `encrypted_blob_hex`), `iv_hex`, `hmac_digest`, versi addendum, dan indeks `primary_icd10` (*Zero-Knowledge Server*). |
| **DS-02** | `users`, `patients`, `doctors`, `staff_members`, `appointments`, `triage_assessments`, `kyc_submissions`, `kyd_submissions`, `family_members` | PostgreSQL 17 (`db` container, UID `70`) | `AST-02`, `AST-06`, `AST-10`, `AST-13` | **Sangat Rahasia / Rahasia `[CRYPTO PARSIAL: Bcrypt $2b$10$, DEK 256-bit, PIN 6-Digit]`**<br>Menyimpan hash kata sandi, identitas pasien/dokter/staf, dokumen ber-watermark, jadwal antrean, triase, dan relasi perwalian keluarga. |
| **DS-03** | `sessions`, `access_grants`, & `active_encounters` | PostgreSQL 17 (`db` container, UID `70`) | `AST-03`, `AST-07`, `AST-10`, `AST-11` | **Rahasia `[CRYPTO PARSIAL: CSPRNG 256-bit Session Token & Encounter Token]`**<br>Menyimpan token sesi aktif yang dapat dicabut instan, tiket izin akses medis berbatas waktu, sesi encounter DPJP, dan izin darurat *Break-Glass* 12 jam. |
| **DS-04** | `resilio_offline_db` (`cached_active_patients`, `offline_clinical_outbox`, `offline_media_blobs`) | IndexedDB Browser Lokal | `AST-05`, `AST-09` | **Sangat Rahasia `[CRYPTO: Ciphertext AES-256-GCM + AAD + HMAC-SHA256]`**<br>Antrean RME dan citra biner terenkripsi yang tersimpan di stasiun poli saat konektivitas ke server pusat terputus. |
| **DS-05** | `security_audit_logs`, `faskes`, & `trouble_tickets` | PostgreSQL 17 (`db` container, UID `70`) | `AST-04`, `AST-08`, `AST-11` | **Internal Kritis (Append-Only Audit & Kill-Switch State)**<br>Menyimpan jejak forensik SIEM, kotak masuk audit pasien, status karantina faskes (`ACTIVE`/`QUARANTINED`), dan tiket kendala teknis. |

### 1.5 Empat Batas Kepercayaan (*Trust Boundaries* — `TB-1` s.d. `TB-4`)

| ID Boundary | Nama Batas Kepercayaan | Garis Demarkasi & Risiko Utama yang Melintasinya |
| :--- | :--- | :--- |
| **TB-1** | **User-to-Browser Interface Boundary** | Memisahkan 4 entitas manusia/perangkat eksternal (`EXT-01`..`EXT-04`) dari DOM aplikasi React 19 di browser. Rentan terhadap manipulasi input formulir, pemalsuan identitas pendaftaran, dan injeksi XSS. |
| **TB-2** | **Browser Memory-to-IndexedDB Storage Boundary** | Memisahkan memori runtime Web Crypto pada tab aktif dari penyimpanan persisten lokal IndexedDB (`DS-04`). Seluruh data medis wajib sudah berbentuk **ciphertext AEAD + HMAC** sebelum melintasi `TB-2`. |
| **TB-3** | **Client-to-Server Network Boundary (Gateway Reverse Proxy + `proxy.ts`)** | Memisahkan browser PWA klien dari jaringan/server aplikasi (`gateway` non-root UID 101 $\rightarrow$ `app:3000` internal untuk Server Actions & 21 Route Handlers API). Rentan terhadap BOLA/IDOR, bypass validasi klien, *brute-force* login, MitM, dan *downtime* jaringan. |
| **TB-4** | **Application Container-to-PostgreSQL Internal Boundary** | Memisahkan proses kontainer aplikasi `app` (non-root `USER node` UID 1000, `cap_drop: ALL`, tanpa publikasi port) dari kontainer basis data `db` PostgreSQL 17 (non-root UID 70, `cap_drop: ALL`, tanpa publikasi port) pada bridge jaringan internal `resilio_internal_net:5432`. |

### 1.6 Katalog Aliran Data (*Data Flows* — `DF-01` s.d. `DF-18`)

| ID Aliran | Sumber $\rightarrow$ Tujuan | Boundary Dilintasi | Deskripsi Muatan & Aset (`AST-*`) | Status Kriptografi |
| :--- | :--- | :---: | :--- | :--- |
| **DF-01** | `EXT-01` $\rightarrow$ `PRC-07` $\rightarrow$ `PRC-01` | `TB-1`, `TB-3` | Registrasi NIK, password, foto KTP & swafoto ber-watermark (`AST-06`, `AST-13`) | `[CRYPTO: TLS + Bcrypt di server + Canvas Watermark]` |
| **DF-02** | `EXT-02` $\rightarrow$ `PRC-01` | `TB-1`, `TB-3` | Registrasi e-KYD dokter atomik ke PostgreSQL: STR, SIP, SK faskes, & kata sandi (`AST-06`, `AST-13`) | `[CRYPTO: TLS + Bcrypt di server]` |
| **DF-03** | `EXT-01..04` $\rightarrow$ `PRC-10` | `TB-1`, `TB-3` | Permintaan autentikasi login (`POST /api/auth/session` / Server Action) & penerbitan cookie sesi (`AST-03`, `AST-13`) | `[CRYPTO: TLS + Bcrypt Compare + CSPRNG 256-bit Cookie]` |
| **DF-04** | `PRC-10` $\leftrightarrow$ `DS-02` / `DS-03` | `TB-4` | Verifikasi `users.password_hash` dan penyimpanan/pencabutan baris `sessions` (`AST-03`, `AST-13`) | `[CRYPTO: Bcrypt Hash + CSPRNG Token]` |
| **DF-05** | `EXT-01` $\rightarrow$ `PRC-02` $\rightarrow$ `DS-02` | `TB-1`, `TB-3`, `TB-4` | Pemesanan jadwal konsultasi, kelola *Family Proxy* (`/api/v1/patients/me/family-members`), dan penerbitan PIN 6-digit (`AST-07`, `AST-10`) | `[CRYPTO: TLS + CSPRNG 6-Digit PIN]` |
| **DF-06** | `EXT-04` $\rightarrow$ `PRC-08` $\rightarrow$ `DS-02` / `DS-03` | `TB-1`, `TB-3`, `TB-4` | Check-in pasien, input `triage_assessments`, validasi PIN 6-digit, dan penerbitan `active_encounters` DPJP (`AST-07`, `AST-10`) | `[CRYPTO: TLS + Verifikasi PIN 6-Digit]` |
| **DF-07** | `EXT-01` $\rightarrow$ `PRC-02` $\rightarrow$ `DS-03` / `PRC-06` | `TB-1`, `TB-3`, `TB-4` | Pemberian izin rujukan & *1-Click Revoke* (`POST /api/v1/access-grants/[id]/revoke`) + pencatatan log `REVOKE_CONSENT` (`AST-04`, `AST-07`) | TLS + Audit Append-Only |
| **DF-08** | `DS-01` / `DS-02` $\rightarrow$ `PRC-02` $\rightarrow$ `PRC-04` $\rightarrow$ `EXT-01`/`EXT-02` | `TB-4`, `TB-3`, `TB-1` | Pengambilan ciphertext RME/citra & DEK (hanya bila izin sah) lalu verifikasi HMAC *constant-time* & dekripsi di browser (`AST-01`, `AST-02`, `AST-09`) | `[CRYPTO: Ciphertext AES-256-GCM + AAD + HMAC-SHA256]` |
| **DF-09** | `EXT-02` $\rightarrow$ `PRC-02` $\leftrightarrow$ `DS-03` | `TB-1`, `TB-3`, `TB-4` | Pencarian NIK / permintaan `GET /api/v1/medical-records/[id]` & `/api/attachments`; validasi Anti-BOLA (tolak `403` + catat `IDOR_BLOCKED`) (`AST-01`, `AST-07`) | TLS + Server Anti-BOLA Gate |
| **DF-10** | `EXT-02` $\rightarrow$ `PRC-02` $\rightarrow$ `DS-03` / `PRC-06` | `TB-1`, `TB-3`, `TB-4` | Aktivasi darurat *Break-Glass* IGD dengan alasan klinis wajib, izin 12 jam, dan alarm `CRITICAL` ke SIEM (`AST-04`, `AST-11`) | TLS + Forensic SIEM Alert |
| **DF-11** | `EXT-02` $\rightarrow$ `PRC-03` / `PRC-09` | `TB-1` | Input narasi SOAP, diagnosis ICD-10, resep, addendum, dan unggah berkas citra biner di browser sebelum enkripsi (`AST-01`, `AST-09`, `AST-12`) | `[CRYPTO: Enkripsi HKDF + AES-256-GCM + AAD + HMAC di Klien]` |
| **DF-12** | `PRC-03` / `PRC-09` $\rightarrow$ `PRC-02` $\rightarrow$ `DS-01` | `TB-3`, `TB-4` | Transmisi daring ciphertext RME, addendum berversi, & citra biner terenkripsi menuju PostgreSQL (`AST-01`, `AST-09`, `AST-12`) | `[CRYPTO: Ciphertext AES-256-GCM + AAD + HMAC-SHA256 + TLS]` |
| **DF-13** | `PRC-03` / `PRC-09` $\rightarrow$ `PRC-05` $\rightarrow$ `DS-04` | `TB-2` | Penyimpanan luring ciphertext RME & citra Blob ke IndexedDB `resilio_offline_db` saat internet faskes putus (`AST-05`, `AST-09`) | `[CRYPTO: Ciphertext AES-256-GCM + AAD + HMAC-SHA256]` |
| **DF-14** | `DS-04` $\rightarrow$ `PRC-05` $\rightarrow$ `PRC-02` $\rightarrow$ `DS-01` | `TB-2`, `TB-3`, `TB-4` | Sinkronisasi antrean luring via `POST /api/sync/outbox` dengan pengecekan status karantina dan verifikasi ulang integritas HMAC (`AST-05`, `AST-08`) | `[CRYPTO: Ciphertext + Verifikasi HMAC Fail-Closed + TLS]` |
| **DF-15** | `EXT-03` $\rightarrow$ `PRC-01` $\rightarrow$ `DS-02` | `TB-1`, `TB-3`, `TB-4` | Peninjauan visual e-KYC/e-KYD dan pembaruan status `VERIFIED` / `doctors.is_active = true` (`AST-06`) | TLS + Admin RBAC Guard |
| **DF-16** | `EXT-03` $\rightarrow$ `PRC-06` $\rightarrow$ `DS-05` | `TB-1`, `TB-3`, `TB-4` | Aktivasi *Ransomware Kill-Switch* (`PATCH /api/v1/faskes/[id]/quarantine`) mengubah status faskes menjadi `QUARANTINED` (`AST-08`, `AST-04`) | TLS + Admin RBAC Guard |
| **DF-17** | `PRC-02` / `PRC-10` $\rightarrow$ `PRC-06` $\rightarrow$ `DS-05` | `TB-4` | Penulisan peristiwa keamanan (`IDOR_BLOCKED`, `HMAC_MISMATCH`, `BREAK_GLASS_ACCESS`, `QUARANTINE_FASKES`) ke `security_audit_logs` (`AST-04`) | Internal Container Bridge `resilio_internal_net` |
| **DF-18** | `DS-05` $\rightarrow$ `PRC-06` $\rightarrow$ `EXT-03` / `EXT-01` | `TB-4`, `TB-3`, `TB-1` | Penyajian *SIEM Live Security Feed* (paginasi server 10 baris/halaman + filter tanggal-waktu) untuk Admin dan Kotak Masuk Audit Medis (batch 5 pesan) untuk Pasien (`AST-04`) | TLS + Role & Owner Filter |

---

## 2. Diagram Alir Data Level 1 (Mermaid — 4 Trust Boundaries & Penanda Kriptografi)

```mermaid
flowchart TD
    subgraph Untrusted_Actors ["Zona Aktor Eksternal (Untrusted)"]
        EXT01["EXT-01: Pasien / Wali Keluarga"]
        EXT02["EXT-02: Dokter DPJP"]
        EXT03["EXT-03: Admin Regulator Kemenkes"]
        EXT04["EXT-04: Staf Nakes Triase & Admisi"]
    end

    TB1{{"TB-1: User-to-Browser Interface Boundary"}}

    subgraph Client_PWA_Zone ["Zona Klien: Browser PWA Runtime (React 19 + Web Crypto API)"]
        PRC03["PRC-03: Client AEAD & HMAC Engine\n[CRYPTO: HKDF + AES-256-GCM + AAD]"]
        PRC04["PRC-04: Constant-Time HMAC Verifier & Decryptor\n[CRYPTO: Fail-Closed]"]
        PRC05["PRC-05: Service Worker & Offline Sync Manager\n(public/sw.js)"]
        PRC07["PRC-07: HTML5 Canvas Auto-Watermarking\n(KTP & Swafoto)"]
        PRC09["PRC-09: Binary Medical Image Crypto Engine\n[CRYPTO: AES-256-GCM Blob]"]
    end

    TB2{{"TB-2: Browser Memory-to-IndexedDB Boundary"}}

    subgraph Local_Storage_Zone ["Zona Penyimpanan Lokal Browser"]
        DS04[("DS-04: IndexedDB resilio_offline_db\n[CRYPTO: Ciphertext SOAP & Media Blobs]")]
    end

    TB3{{"TB-3: Client-to-Server Network Boundary (Reverse Proxy Gateway + Next.js proxy.ts)"}}

    subgraph Server_App_Zone ["Zona Server: Container gateway (UID 101) + app Next.js 16 (USER node UID 1000, Port Tidak Dipublikasikan)"]
        PRC10["PRC-10: Stateful Session, Bcrypt & Rate Limiter\n[CRYPTO: Bcrypt + 256-bit Cookie + HTTP 429]"]
        PRC01["PRC-01: e-KYC & e-KYD Verification Service\n(Atomic Pending -> Verified)"]
        PRC02["PRC-02: Gateway, Server Auth Guard, Zod v4 & Anti-BOLA\n(Server Actions & 21 Route Handlers API)"]
        PRC08["PRC-08: Triage, 6-Digit PIN & DPJP Encounter Issuer"]
        PRC06["PRC-06: SIEM Paginated Logger & Kill-Switch Engine\n(Quarantined Guard)"]
    end

    TB4{{"TB-4: App Container-to-PostgreSQL Internal Boundary (resilio_internal_net:5432)"}}

    subgraph Database_Zone ["Zona Basis Data Internal (PostgreSQL 17 UID 70 — Port 5432 Tidak Dipublikasikan)"]
        DS01[("DS-01: medical_records & medical_images\n[CRYPTO: Zero-Knowledge AES-GCM + HMAC]")]
        DS02[("DS-02: users, patients, doctors, staff, appointments, triage, kyc/kyd, family\n[CRYPTO PARSIAL: Bcrypt, DEK 256-bit, PIN]")]
        DS03[("DS-03: sessions, access_grants & active_encounters\n[CRYPTO PARSIAL: 256-bit Session & Encounter Token]")]
        DS05[("DS-05: security_audit_logs, faskes & trouble_tickets\n(Append-Only SIEM & Kill-Switch)")]
    end

    %% Alur Registrasi & Autentikasi
    EXT01 -->|"DF-01: KTP/Selfie & NIK"| TB1
    TB1 --> PRC07
    PRC07 -->|"DF-01: Berkas Ber-Watermark"| TB3
    EXT02 -->|"DF-02: STR/SIP e-KYD"| TB1
    EXT01 & EXT02 & EXT03 & EXT04 -->|"DF-03: Login Kredensial"| TB1
    TB1 -->|"DF-02 / DF-03 [CRYPTO: TLS]"| TB3
    TB3 --> PRC01
    TB3 --> PRC10
    PRC10 <-->|"DF-04: Bcrypt & Session"| TB4
    TB4 <--> DS02
    TB4 <--> DS03

    %% Alur Booking, Triase, PIN & Consent
    EXT01 -->|"DF-05 / DF-07: Booking, Family & Revoke"| TB1
    EXT04 -->|"DF-06: Check-in, Triase & PIN"| TB1
    TB3 --> PRC02
    TB3 --> PRC08
    PRC08 -->|"DF-06: Active Encounter"| TB4
    PRC02 -->|"DF-05 / DF-07 / DF-09: Cek Grant & Mutasi"| TB4

    %% Alur Pemeriksaan Klinis, Enkripsi Klien, Offline & Sync
    EXT02 -->|"DF-11: Input SOAP, Addendum & Citra"| TB1
    TB1 --> PRC03
    TB1 --> PRC09
    PRC03 & PRC09 -->|"DF-13 [CRYPTO: Ciphertext Offline]"| TB2
    TB2 --> PRC05
    PRC05 <-->|"DF-13 / DF-14 [CRYPTO]"| DS04
    PRC03 & PRC09 -->|"DF-12 [CRYPTO: Ciphertext Online]"| TB3
    PRC05 -->|"DF-14 [CRYPTO: POST /api/sync/outbox]"| TB3
    PRC02 -->|"DF-12 / DF-14 [CRYPTO: Simpan RME]"| TB4
    TB4 <--> DS01

    %% Alur Dekripsi RME & Break-Glass
    EXT02 -->|"DF-09 / DF-10: Lookup NIK & Break-Glass"| TB1
    DS01 -->|"DF-08 [CRYPTO: Ciphertext + HMAC]"| TB4
    PRC02 -->|"DF-08 [CRYPTO: Kirim ke Pemilik/DPJP Sah]"| TB3
    TB3 --> PRC04
    PRC04 -->|"DF-08: Plaintext Terverifikasi"| EXT01
    PRC04 -->|"DF-08: Plaintext Terverifikasi"| EXT02

    %% Alur Admin Regulator, SIEM & Kill-Switch
    EXT03 -->|"DF-15 / DF-16: Verifikasi KYC/KYD & Kill-Switch"| TB1
    PRC01 -->|"DF-15: Aktivasi Akun"| TB4
    PRC02 & PRC10 -->|"DF-17: Security Events"| PRC06
    TB3 --> PRC06
    PRC06 <-->|"DF-16 / DF-17 / DF-18: SIEM & Quarantine"| TB4
    TB4 <--> DS05
    PRC06 -->|"DF-18: SIEM Paginated & Patient Audit Inbox"| TB3

    classDef cryptoProtected fill:#dcfce7,stroke:#15803d,stroke-width:2px,color:#14532d;
    classDef boundary fill:#fee2e2,stroke:#b91c1c,stroke-width:2px,stroke-dasharray: 6 4,color:#7f1d1d;
    class PRC03,PRC04,PRC09,PRC10,DS01,DS02,DS03,DS04 cryptoProtected;
    class TB1,TB2,TB3,TB4 boundary;
```

---

## 3. Titik Penegakan Keamanan Kriptografi & Otorisasi (*Enforcement Points*)

1. **Enforcement Point 1 — Enkripsi AEAD & Pemisahan Kunci Klien (`PRC-03` & `PRC-09`, sebelum `TB-2` / `TB-3`)**:
   - Seluruh narasi klinis SOAP, addendum versi baru, dan berkas citra biner (`medical_images`) dienkripsi di browser menggunakan `HKDF-SHA256` (`encKey` terpisah dari `macKey`), `AES-256-GCM` dengan IV 96-bit CSPRNG (`crypto.getRandomValues`), serta `AAD` terstruktur `PATIENT:{id}|RECORD:{id}|V:{v}` sebelum menyentuh IndexedDB (`DS-04`) maupun jaringan (`TB-3`).
2. **Enforcement Point 2 — Verifikasi Integritas *Fail-Closed* (`PRC-04` & `PRC-02`)**:
   - Digest `HMAC-SHA256` diverifikasi menggunakan `crypto.subtle.verify` (*constant-time*, anti-CWE-208) baik sebelum dekripsi di browser maupun saat sinkronisasi luring pada `POST /api/sync/outbox`. Perbedaan 1 bit langsung membatalkan proses dan mencatat event `HMAC_MISMATCH` (`CRITICAL`) ke `DS-05`.
3. **Enforcement Point 3 — Reverse Proxy Gateway, Sesi Persisten, Rate Limit & Anti-BOLA (`PRC-10`, `PRC-02`, `PRC-08` pada `TB-3`)**:
   - `gateway` (`nginx-unprivileged`) menjadi satu-satunya titik masuk terkontrol menuju container `app:3000` (port `app` tidak dipublikasikan ke host). `proxy.ts` memutus permintaan dasbor tanpa cookie `HttpOnly` yang sah; `PRC-10` menegakkan `Bcrypt` + *sliding-window rate limit* (`HTTP 429`) + pesan gagal seragam (`CWE-204`); `PRC-02` memeriksa `requireSession()`/`requireApiSession()`, skema `Zod v4`, dan kepemilikan `access_grants` aktif sebelum menyentuh `TB-4`.
4. **Enforcement Point 4 — Isolasi Host VM, Container Non-Root & Ransomware Kill-Switch (`PRC-06` pada `TB-3` & `TB-4`)**:
   - Host VM Linux diperkeras pada level OS (SSH key-only, `PermitRootLogin no`, UFW, sysctl, Lynis $\ge 70$), sementara seluruh container (`gateway` UID 101, `app` UID 1000, `db` UID 70) berjalan non-root dengan `cap_drop: ALL`, `no-new-privileges:true`, dan jaringan internal `resilio_internal_net`. Faskes berstatus `QUARANTINED` langsung diblokir oleh `PRC-06`.

---
