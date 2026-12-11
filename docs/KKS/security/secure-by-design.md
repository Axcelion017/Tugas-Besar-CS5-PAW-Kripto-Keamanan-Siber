# Arsitektur *Secure by Design* — JagaMedis (`v0.3.6`)

> **Metadata Dokumen**
> - **Proyek**: JagaMedis (sebelumnya Resilio-Health) — Cryptographic Offline-First HIS & RME
> - **Versi Basis Kode**: `v0.3.6` (Next.js 16 App Router, PostgreSQL 17 + Prisma 7, 37 API Route Handlers, 18 Model & 16 Enum)
> - **Tanggal Penyusunan**: 11 Desember 2026
> - **Cakupan**: Dokumentasi lengkap **8 Pilar *Secure by Design*** JagaMedis beserta diagram alur (*flowchart* / *sequence diagram*), penjelasan teknis mekanisme, bukti berkas implementasi aktual, standar acuan internasional & regulasi nasional, serta keterlacakan ke rencana hardening lanjutan ([rencana-hardening-keamanan-dan-siem.md](../../perencanaan/rencana-hardening-keamanan-dan-siem.md)).
> - **Katalog Standar Pusat**: [matriks_standar_acuan_v0.3.md](../../standar/matriks_standar_acuan_v0.3.md)

---

## Ringkasan 8 Pilar *Secure by Design* JagaMedis

*Secure by Design* (merujuk prinsip **CISA Secure by Design** dan **NIST SP 800-160 Vol. 1**) menuntut agar kontrol keamanan dibangun sejak tahap rancangan skema data, batas modul, protokol API, dan topologi infrastruktur — bukan ditambahkan sebagai tambalan pasca-insiden. Pada JagaMedis, pendekatan ini diwujudkan melalui 8 pilar terpadu berikut:

1. **Zero-Knowledge & *Privacy by Design* pada Lapisan Data** (Kriptografi Sisi Klien)
2. ***Least Privilege*, *Separation of Duties*, & Anti-BOLA** (4-Role RBAC + Consent/PIN/Break-Glass)
3. ***Fail-Closed* (Gagal Tertutup), Validasi Berlapis Zod v4, & RFC 9457**
4. **Isolasi Batas Client-Side vs Server-Side** (*Compile-Time Trust Boundary*)
5. **Immutability, Integritas Medikolegal, & Retensi Data** (*Append-Only* + `RESTRICT`)
6. **Pertahanan Autentikasi Berlapis** (*Defense-in-Depth Auth*, Rate Limit, & Anti-Enumeration)
7. **Ketahanan Insiden, *Blast-Radius Containment*, & Audit Forensik** (*Kill-Switch* + Offline PWA + SIEM)
8. **Hardening Infrastruktur, *Supply Chain Security*, & *Threat Modeling* Sejak Desain**

---

## Pilar 1 — Zero-Knowledge & *Privacy by Design* pada Lapisan Data (Kriptografi Sisi Klien)

### Penjelasan Lengkap
Rekam medis elektronik (SOAP, diagnosis, resep, dan citra diagnostik) adalah data pribadi bersifat spesifik dengan dampak kebocoran tertinggi. Oleh karena itu, skema basis data `prisma/schema.prisma` sejak awal memisahkan metadata operasional (`primary_icd10`, foreign key, timestamp) dari muatan klinis terenkripsi (`encrypted_payload`, `iv_hex`, `hmac_digest`) pada `medical_records` dan `medical_images`.

Seluruh proses enkripsi dan dekripsi berjalan menggunakan **W3C Web Crypto API** murni di sisi klien dengan urutan ketat *Encrypt-then-MAC* dan *Verify-then-Decrypt*:
- **Validasi Heksadesimal Ketat (`lib/crypto/hex.ts`)**: Menolak input non-hex, spasi, prefiks `0x`, panjang ganjil, atau ukuran byte salah secara *Fail-Closed* (menghilangkan koersi diam-diam `NaN -> 0x00`).
- **Pemisahan Kunci Konsisten (`lib/crypto/hkdf.ts`)**: Menggunakan `HKDF-SHA256` (RFC 5869, `extractable: false`) untuk menurunkan dua sub-kunci independen dari Master Key 256-bit pasien: `encKey` khusus `AES-256-GCM` dan `macKey` khusus `HMAC-SHA256`. Cabang fallback `legacy-aes` (penggunaan kunci mentah) telah dihapus permanen di `features/medical-records/crypto-service.ts`.
- **AEAD + CSPRNG IV + AAD (`lib/crypto/aes.ts`)**: Setiap simpan membangkitkan IV 96-bit (12 byte) baru via `crypto.getRandomValues()` dan mengikat konteks `AAD` (`PATIENT:{patientId}|RECORD:{recordId}|V:{version}` untuk SOAP dan `PATIENT:{patientId}|RECORD:{recordId}|IMG:{imageId}` untuk citra medis biner) guna mencegah *record swapping*.
- **Verifikasi *Constant-Time* (`lib/crypto/hmac.ts`)**: Menggunakan `crypto.subtle.verify("HMAC", ...)` untuk teks maupun citra biner guna mencegah *timing side-channel attack* (CWE-208). Jika 1 bit berubah, sistem menolak dekripsi total dan mengirim event `HMAC_MISMATCH` (`CRITICAL`) ke SIEM.

*(Catatan transparansi batas saat ini: Kolom `patients.encryption_key_hex` pada versi demo/akademik masih disimpan di DB sebelum peningkatan Key Wrapping `Argon2id`/`PBKDF2` dan X25519 pada rencana `P-10`.)*

### Diagram Alur Pilar 1

```mermaid
flowchart TD
    A["Plaintext SOAP atau Citra Biner + Master Key 256-bit"] --> B["Strict Hex Validation (lib/crypto/hex.ts)"]
    B -->|Format Cacat / Non-Hex| X1["Fail-Closed: Tolak Operasi"]
    B -->|Valid 64-Hex| C["HKDF-SHA256 RFC 5869 (extractable: false)"]
    C --> D1["encKey (Khusus AES-256-GCM)"]
    C --> D2["macKey (Khusus HMAC-SHA256)"]
    D1 --> E["CSPRNG IV 96-bit + AAD Konteks (PATIENT|RECORD|V atau IMG)"]
    E --> F["AES-256-GCM Encrypt (Tag 128-bit)"]
    F --> G["Ciphertext Hex"]
    G --> H["Web Crypto HMAC-SHA256 Sign (macKey)"]
    D2 --> H
    H --> I["Simpan ke PostgreSQL / IndexedDB (Opaque Ciphertext + IV + HMAC)"]
    I --> J["Saat Dibaca: Verify-then-Decrypt"]
    J --> K["crypto.subtle.verify HMAC Constant-Time"]
    K -->|Tidak Cocok / Tampered| X2["Fail-Closed: Blokir Dekripsi + Catat SIEM HMAC_MISMATCH"]
    K -->|Sah| L["AES-256-GCM Decrypt + Verifikasi AAD & Tag 128-bit"]
    L -->|Tag / AAD Salah| X2
    L -->|Valid| M["Plaintext Klinis Tampil di Memori Browser"]
```

### Standar Acuan & Regulasi Pilar 1
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **NIST SP 800-38D** | Mode AEAD AES-256-GCM, IV 96-bit CSPRNG unik, AAD, tag 128-bit | `lib/crypto/aes.ts`, `features/medical-records/crypto-service.ts` |
| **NIST SP 800-57 Part 1 & RFC 5869** | Pemisahan kunci (*Key Separation*) via HKDF-SHA256 | `lib/crypto/hkdf.ts` (0 fallback `legacy-aes`) |
| **RFC 2104, NIST SP 800-107, & CWE-208** | Integritas HMAC-SHA256 dan verifikasi waktu konstan | `lib/crypto/hmac.ts` (`crypto.subtle.verify`) |
| **W3C Web Cryptography API** | Primitif kriptografi native `crypto.subtle` & `crypto.getRandomValues` | Seluruh modul `lib/crypto/*`, `tests/crypto.test.ts` (11/11 lulus) |
| **UU PDP No. 27/2022 (Pasal 4, 35, 39)** | Perlindungan tingkat tinggi Data Pribadi Spesifik (kesehatan) | Pemisahan ciphertext dari metadata & penyimpanan zero-knowledge |
| **UU ITE No. 1/2024** | Keutuhan informasi elektronik sebagai alat bukti sah | Verifikasi HMAC + AAD pada RME & lampiran citra |

---

## Pilar 2 — *Least Privilege*, *Separation of Duties*, & Anti-BOLA (4-Role RBAC + Consent/PIN/Break-Glass)

### Penjelasan Lengkap
JagaMedis memisahkan wewenang secara struktural ke dalam **4 peran terisolasi** (`pasien`, `staf`, `nakes`, `admin`) untuk mencegah penyalahgunaan hak akses (*Privilege Abuse*) maupun pengintipan data antar-pasien (*Broken Object Level Authorization* / IDOR):
- **Pemisahan Tugas (*Separation of Duties*)**: Staf faskes (`staf`) hanya menangani admisi, triase vital, dan rujukan — dilarang menulis SOAP (`403`). Dokter (`nakes`) tidak dapat membuka rekam medis pasien sembarangan meski mengetahui NIK; pembukaan data wajib melewati **`AccessGrant`** aktif, tiket **`ActiveEncounter`** hasil verifikasi **PIN 6-digit pasien**, atau protokol darurat **`Break-Glass` IGD** (wajib indikasi klinis + memicu alarm SIEM `CRITICAL`). Admin (`admin`) mengelola verifikasi e-KYC/e-KYD, Master Faskes, dan SIEM tanpa pernah melihat plaintext isi penyakit pasien.
- **Pertahanan Berlapis Melampaui `proxy.ts` (Mitigasi `CVE-2025-29927`)**: `proxy.ts` hanya bertindak sebagai perimeter luar (pengalihan cepat ke `/login`). Otorisasi sebenarnya **selalu ditegakkan di lapisan server** oleh `requireSession()` (`features/auth/guard.ts`) pada setiap Server Action dan `requireApiSession()` (`lib/api/auth.ts`) pada setiap Route Handler `/api/v1/*`, mengambil identitas aktor mutlak dari tabel `sessions` PostgreSQL — bukan dari parameter input klien. Pelanggaran RBAC/BOLA langsung ditolak `403` dan dicatat sebagai `IDOR_BLOCKED` di `security_audit_logs`.

### Diagram Alur Pilar 2

```mermaid
sequenceDiagram
    participant C as Klien Browser / API
    participant P as proxy.ts (Perimeter Luar)
    participant G as Guard Server (requireApiSession / requireSession)
    participant DB as PostgreSQL (sessions, access_grants, active_encounters)
    participant S as SIEM (security_audit_logs)

    C->>P: Permintaan Rute Terproteksi + Cookie better-auth.session_token
    alt Cookie Kosong pada Rute Halaman
        P-->>C: 307 Redirect ke /login
    else Cookie Ada atau Akses Langsung /api/v1/*
        P->>G: Teruskan ke Server Action / Route Handler
        G->>DB: Verifikasi token sesi, expiresAt, dan isRevoked
        alt Sesi Tidak Sah / Kedaluwarsa
            G-->>C: 401 Unauthorized (RFC 9457)
        else Sesi Sah
            G->>G: Cek Whitelist Peran (allowedRoles — Anti-BFLA)
            alt Peran Tidak Berwenang
                G->>S: Catat IDOR_BLOCKED (CRITICAL)
                G-->>C: 403 Forbidden (RFC 9457)
            else Peran Sesuai
                G->>DB: Cek Kepemilikan (patientId === session.id) atau AccessGrant / ActiveEncounter / Break-Glass
                alt Bukan Pemilik & Tanpa Izin Klinis
                    G->>S: Catat IDOR_BLOCKED (CRITICAL)
                    G-->>C: 403 Forbidden (RFC 9457)
                else Akses Terotorisasi
                    G-->>C: 200 OK / 201 Created (Data Ter-scope sesuai Peran)
                end
            end
        end
    end
```

### Standar Acuan & Regulasi Pilar 2
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **OWASP ASVS v4.0 (V4 Access Control)** | *Deny by Default*, penegakan otorisasi server-side di setiap titik masuk | `features/auth/guard.ts`, `lib/api/auth.ts`, `proxy.ts` |
| **OWASP API Security Top 10 (2023)** | API1 (BOLA/IDOR), API3 (BOPLA), API5 (BFLA) | Anti-BOLA pada RME, lampiran, antrean, keluarga, rujukan; diuji `20/20` di `tests/access-control.test.ts` |
| **OWASP Top 10:2025 (A01)** | *Broken Access Control* & mitigasi *middleware bypass* (`CVE-2025-29927`) | Otorisasi pada *Data Access Layer* (tidak hanya di `proxy.ts`) |
| **ISO 27799** | *Role Segregation* kesehatan & protokol akses darurat *Break-Glass* IGD | `POST /api/v1/break-glass`, `POST /api/v1/appointments/[id]/assign-dpjp` (PIN 6-digit) |
| **UU PDP No. 27/2022 (Pasal 8, 20, 40)** | Persetujuan eksplisit (*Explicit Consent*), hak cabut (*1-Click Revoke*), & transparansi akses | `access_grants`, `POST /api/v1/access-grants/[id]/revoke`, `/pasien/audit-log` |

---

## Pilar 3 — *Fail-Closed* (Gagal Tertutup), Validasi Berlapis Zod v4, & Standar Galat RFC 9457

### Penjelasan Lengkap
Setiap masukan yang melintasi batas kepercayaan (*Trust Boundary*) diperlakukan sebagai **tidak tepercaya** (*Never Trust Client Input*). Meskipun antarmuka memiliki validasi UX, seluruh keputusan penerimaan data tetap diperiksa ulang di server sebelum menyentuh basis data:
- **Validasi Path ID Sebelum Prisma**: Setiap Route Handler dinamis `[id]` melakukan `await context.params` (konvensi Next.js 16) lalu memvalidasi formatnya dengan `validatePathId()` (`^[A-Za-z0-9_-]{3,36}$`). ID ilegal langsung ditolak `400 Bad Request` sebelum kueri DB dijalankan.
- **Skema Validasi Tipe Aman Zod v4 (`lib/validations/` & `lib/validations/api/*`)**:
  - Mengunci rentang fisiologis tanda vital (sistolik 70–250 mmHg, diastolik 40–150 mmHg, suhu 30–45 C), pola kode diagnosis ICD-10 WHO, format NIK 16 digit, serta kotak centang medikolegal.
  - Pada pemesanan & perubahan jadwal (`RescheduleAppointmentSchema` & `UpdateAppointmentApiSchema`), server memvalidasi keabsahan kalender nyata (menolak tanggal mustahil seperti `2026-02-30`), menolak tanggal lampau WIB, dan membatasi jam praktik `07:00-21:00`.
- **Respons Galat Standar RFC 9457 (`lib/api/problem.ts`)**: Seluruh kegagalan dikembalikan secara gagal tertutup dengan `Content-Type: application/problem+json; charset=utf-8` berisi `{ type, title, status, detail, instance, errors[] }` tanpa membocorkan *stack trace* Prisma atau struktur tabel internal. Kesalahan Prisma dipetakan deterministik (`P2025 -> 404`, `P2002/P2003 -> 409`).

### Diagram Alur Pilar 3

```mermaid
flowchart LR
    A["Request HTTP / Server Action"] --> B["Validasi Path ID (validatePathId)"]
    B -->|Ilegal| E400["400 Bad Request (RFC 9457)"]
    B -->|Valid| C["Parse JSON Aman (parseJsonObject)"]
    C -->|JSON Rusak| E400
    C -->|Objek Valid| D["Validasi Skema Zod v4 (Klinis / Jadwal / Auth / API)"]
    D -->|Melanggar Skema| E422["422 Unprocessable Entity + fieldErrors[]"]
    D -->|Lolos Zod| E["Validasi Semantik & Bisnis (Alergi, Kalender WIB, Status Karantina, Hex Kripto)"]
    E -->|Pelanggaran Aturan| E40X["403 / 409 / 422 Fail-Closed (Zero Mutasi DB)"]
    E -->|Seluruh Gerbang Lulus| F["Eksekusi Transaksi Prisma PostgreSQL"]
    F -->|Error DB P2002/P2003/P2025| EDB["Pemetaan Aman 404 / 409 / 500 (Tanpa Stack Trace)"]
    F -->|Sukses| OK["200 OK / 201 Created / 204 No Content"]
```

### Standar Acuan & Regulasi Pilar 3
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **RFC 9457** | *Problem Details for HTTP APIs* (`application/problem+json`) | `lib/api/problem.ts` pada seluruh 35 Route Handlers `/api/v1/*` |
| **RFC 9110 & OpenAPI 3.1.0** | Semantik kode status HTTP & kontrak API mesin-terbaca | `GET /api/v1/openapi.json`, `docs/api/openapi.yaml`, `docs/PAW/rest_api_v1.md` |
| **OWASP ASVS v4.0 (V5 Validation)** | Validasi input sisi server *allow-list* yang tidak dapat dilewati dari klien | `lib/validations/*`, `lib/validations/api/*`, `tests/validations.test.ts` (19/19 lulus) |
| **NISTIR 7804** | Pencegahan kesalahan input klinis & peringatan kontraindikasi alergi | Validasi rentang tanda vital, Sticky Patient Banner, & deteksi alergi resep (`UR-T10`) |

---

## Pilar 4 — Isolasi Tegas Batas Client-Side vs Server-Side (*Compile-Time Trust Boundary*)

### Penjelasan Lengkap
Pada framework full-stack seperti Next.js App Router, risiko besar yang sering muncul adalah tercampurnya kode akses database, store sesi, atau data fixture sensitif ke dalam bundel JavaScript yang dikirim ke peramban klien. JagaMedis menegakkan **Arsitektur 3-Lapisan Modul** secara *compile-time*:
1. **Lapisan Server-Only (`import "server-only"`, `"use server"`, `app/api/**`)**: Meliputi koneksi database (`lib/db/prisma.ts`, membungkus `lib/db/prisma-client.ts` khusus CLI `tsx prisma/seed.ts`), autentikasi & manajemen sesi Better Auth terpadu (`lib/auth.ts`, `lib/dal.ts`, `lib/auth/better-auth-session.ts`), pembatas laju (`lib/auth/rateLimit.ts`), layanan bisnis API (`lib/api/services/*`), guard otorisasi (`features/auth/guard.ts`, `lib/api/auth.ts`), dan kueri Server Components (`features/*/queries.ts`). Apabila sebuah komponen `"use client"` secara tidak sengaja mengimpor modul ini, bundler Turbopack langsung menggagalkan kompilasi.
2. **Lapisan Client-Only (`"use client"`, `lib/client/`, `lib/storage/`)**: Hanya berisi cache tampilan sesi non-rahasia (`lib/client/session.ts`), penyimpanan offline IndexedDB (`lib/storage/indexedDb.ts`), dan komponen antarmuka (`components/`). Zero password/fixture demo di bundel browser — *Quick Demo* berjalan melalui `demoLoginByRoleServerAction` yang dikunci `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`, sedangkan data akun sintetis seed terisolasi di `prisma/fixtures/demo-users.ts`.
3. **Lapisan Isomorphic Shared**: Kontrak tipe (`lib/auth/types.ts`), kriptografi Web Crypto (`lib/crypto/*`), dan skema Zod v4 (`lib/validations/*`) yang aman dijalankan di browser maupun server.
4. **Higiene Modularitas**: Seluruh **42 berkas** di `features/` dijaga $\le 350$ baris (maksimum 341 baris) agar mudah diaudit keamanannya.

### Diagram Alur Pilar 4

```mermaid
flowchart TD
    subgraph CLIENT["Lapisan Client-Side (Browser Untrusted — TB-2)"]
        C1["Halaman & Komponen UI ('use client')"]
        C2["lib/client/session.ts (Cache Tampilan Sesi)"]
        C3["lib/storage/indexedDb.ts (Outbox & Blob Terenkripsi)"]
    end

    subgraph SHARED["Lapisan Isomorphic Shared (Aman Lintas Lingkungan)"]
        S1["lib/auth/types.ts & demoConfig.ts"]
        S2["lib/crypto/{hex,hkdf,aes,hmac}.ts (Web Crypto API)"]
        S3["lib/validations/* (Skema Zod v4)"]
    end

    subgraph SERVER["Lapisan Server-Only (Trusted Backend — TB-3)"]
        SV1["Route Handlers app/api/v1/* & Server Actions features/*"]
        SV2["Guard & Services: import 'server-only' (guard.ts, lib/api/services/*)"]
        SV3["lib/db/prisma.ts, lib/auth.ts, lib/dal.ts & lib/auth/{better-auth-session,rateLimit}.ts"]
        SV4["prisma/fixtures/demo-users.ts (Khusus CLI Seed)"]
    end

    C1 --> S1
    C1 --> S2
    C1 --> S3
    C1 -.->|"HTTP / Server Action (Cookie HttpOnly)"| SV1
    SV1 --> S1
    SV1 --> S2
    SV1 --> S3
    SV1 --> SV2
    SV2 --> SV3
    C1 --x|"Impor Langsung Diblokir Compile-Time oleh server-only"| SV3
```

### Standar Acuan & Regulasi Pilar 4
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **OWASP ASVS v4.0 (V1 Architecture)** | Pemisahan tegas *trusted server boundary* dan *untrusted client* | `import "server-only"` pada seluruh modul server + `lib/client/` |
| **OWASP API3:2023 (BOPLA)** | Pencegahan kebocoran properti/kredensial sensitif ke respons/bundel klien | Penghapusan literal password klien (`demoLoginByRoleServerAction`), isolasi `prisma/fixtures/` |
| **ISO/IEC 25010** | *Maintainability* & *Modularity* untuk kemudahan audit keamanan | 42/42 berkas `features/` $\le 350$ LOC (diverifikasi di `tests/phase4-ui-a11y-devops.test.ts`) |
| **NIST SP 800-160 Vol. 1** | *Trust Boundary Isolation* pada rekayasa sistem aman | Batas *compile-time* Next.js Turbopack + alias Vitest `lib/server/server-only-noop.ts` |

---

## Pilar 5 — Immutability, Integritas Medikolegal, & Retensi Data (*Append-Only* + `RESTRICT`)

### Penjelasan Lengkap
Rekam medis elektronik merupakan dokumen bukti hukum medikolegal yang dilarang diubah secara diam-diam atau dihapus setelah disahkan dokter (Pasal 21 Permenkes RI No. 24/2022). JagaMedis menegakkan prinsip *immutability* di tiga lapisan sekaligus:
- **Lapisan API HTTP**: Permintaan `PUT` dan `DELETE` pada `/api/v1/medical-records/[id]` secara eksplisit ditolak dengan **`405 Method Not Allowed`** beserta header `Allow: GET` (`app/api/v1/medical-records/[id]/route.ts`).
- **Lapisan Logika Koreksi (*Append-Only Addendum*)**: Revisi klinis wajib dibuat melalui `POST /api/v1/medical-records/[id]/addenda` atau `features/medical-records/addendum-actions.ts` yang menerbitkan baris baru dengan `version + 1`, `parentRecordId` menunjuk ke berkas induk, alasan klinis wajib (`addendumReason`), dan AAD baru (`V:{version}`) sehingga riwayat asli tetap utuh 100%.
- **Lapisan Basis Data PostgreSQL (`onDelete: Restrict`)**: Relasi antara `Patient`, `Doctor`, `Faskes`, `Appointment`, `MedicalRecord`, dan `Referral` menggunakan aturan `onDelete: Restrict`. Upaya penghapusan entitas master/pasien yang masih memiliki rekam medis atau kunjungan aktif langsung ditolak mesin PostgreSQL dan dipetakan API menjadi **`409 Conflict`**.

### Diagram Alur Pilar 5

```mermaid
flowchart LR
    A["Rekam Medis v1 Disahkan Dokter (Terenkripsi AEAD + AAD V:1)"] --> B{"Permintaan Modifikasi / Hapus?"}
    B -->|"PUT atau DELETE /api/v1/medical-records/[id]"| C["405 Method Not Allowed (Allow: GET)"]
    B -->|"POST /api/v1/medical-records/[id]/addenda"| D["Validasi Dokter + Alasan Koreksi Wajib"]
    D --> E["Buat Baris RME Baru (version = v + 1, parentRecordId = v1, AAD V:2)"]
    E --> F["Riwayat v1 Tetap Utuh + Silsilah Revisi v2 Tersimpan"]
    A --> G{"Upaya DELETE Pasien / Faskes Berelasi?"}
    G -->|"DELETE /api/v1/faskes/[id] atau SQL DELETE"| H["PostgreSQL onDelete: Restrict (P2003)"]
    H --> I["409 Conflict: Retensi Data Medikolegal Terjaga"]
```

### Standar Acuan & Regulasi Pilar 5
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **Permenkes RI No. 24/2022 (Pasal 13, 21, 39)** | Sifat permanen RME, koreksi wajib via addendum, kewajiban retensi data | `PUT`/`DELETE` `405`, `POST .../addenda`, `onDelete: Restrict` |
| **UU Kesehatan No. 17/2023 & UU ITE No. 1/2024** | Keabsahan dan keterlacakan riwayat dokumen medis elektronik | Silsilah `parentRecordId` + atribusi STR dokter + stempel waktu |
| **WHO ICD-10 & ICD-9-CM** | Standarisasi kode diagnosis dan tindakan medis lintas faskes | Kolom indeks `primary_icd10` & validasi Zod `lib/validations/clinical.ts` |
| **RFC 9110** | Penggunaan akurat `405 Method Not Allowed` (`Allow`) & `409 Conflict` | `app/api/v1/medical-records/[id]/route.ts`, `tests/transaction.test.ts` |

---

## Pilar 6 — Pertahanan Autentikasi Berlapis (*Defense-in-Depth Auth*, Rate Limit, & Anti-Enumeration)

### Penjelasan Lengkap
Lapisan autentikasi JagaMedis dirancang untuk menahan serangan *brute-force*, *credential stuffing*, *account enumeration*, dan pembajakan sesi (*session hijacking*):
- ***Sliding-Window Rate Limiting*** (`lib/auth/rateLimit.ts`): Membatasi percobaan login hingga 10 kali per menit per kunci; saat terlampaui, mengembalikan **`429 Too Many Requests`** disertai header **`Retry-After`** dan catatan SIEM `WARN`.
- **Anti-*Account Enumeration* (`CWE-204`)**: Baik saat akun tidak ditemukan maupun saat kata sandi salah, sistem mengembalikan pesan galat identik (`UNIFORM_LOGIN_ERROR = "Kredensial atau kata sandi tidak valid."`) dan menjalankan pembandingan **`DUMMY_BCRYPT_HASH`** ketika pengguna tidak ditemukan agar waktu respons setara.
- **100% Slow Hashing Bcrypt**: Seluruh kata sandi disimpan sebagai hash `$2b$10$` (10 salt rounds) di `users.password_hash` tanpa cabang fallback plaintext.
- **Sesi Stateful Persisten PostgreSQL + Cookie `HttpOnly`**: Token sesi disimpan pada tabel `sessions` (bukan JWT stateless) sehingga mendukung pencabutan instan (*Instant Revocation*) saat logout atau insiden keamanan, dengan cookie `HttpOnly`, `SameSite=Lax`, `Secure` di produksi, `Max-Age=14400`, serta 6 **OWASP Security Headers** di `next.config.ts`.

*(Catatan peningkatan terencana: Hashing SHA-256 token sesi 256-bit, rate limiter terdistribusi Redis/Nginx, CSP Nonce, dan MFA TOTP/Email OTP tercatat pada [rencana-hardening-keamanan-dan-siem.md](../../perencanaan/rencana-hardening-keamanan-dan-siem.md).)*

### Diagram Alur Pilar 6

```mermaid
flowchart TD
    A["POST /api/v1/auth/session atau loginServerAction"] --> B["Cek Sliding-Window Rate Limiter (10 req / 60 detik)"]
    B -->|Terlampaui| R429["429 Too Many Requests + Header Retry-After + Log SIEM WARN"]
    B -->|Diizinkan| C["Lookup User di PostgreSQL (username / email / NIK / STR)"]
    C -->|User Tidak Ada| D1["Jalankan Dummy bcrypt.compare (Konstan Timing CWE-204)"]
    D1 --> R401["401 Unauthorized: Pesan Galat Seragam"]
    C -->|User Ditemukan| D2["Verifikasi bcrypt.compare terhadap password_hash ($2b$10$)"]
    D2 -->|Sandi Salah| R401
    D2 -->|Sandi Cocok| E["Cek AccountStatus (Tolak SUSPENDED / REJECTED -> 403)"]
    E -->|Status Aktif| F["Reset Rate Limit + Simpan Sesi ke PostgreSQL (sessions)"]
    F --> G["Set Cookie HttpOnly SameSite=Lax + Catat Audit Log LOGIN"]
    G --> H["200 OK: Arahkan ke Dasbor Peran"]
```

### Standar Acuan & Regulasi Pilar 6
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **OWASP ASVS v4.0 (V2 & V3)** | Autentikasi kuat, anti-automasi, dan manajemen sesi sisi server | `lib/auth.ts`, `lib/auth/better-auth-session.ts`, `lib/api/services/session-service.ts` |
| **OWASP Top 10:2025 (A07)** | Pencegahan *Authentication Failures* | Rate limiter `429`, Bcrypt 100%, sesi stateful revocable |
| **OWASP Password Storage Cheat Sheet** | Slow adaptive hashing ber-salt unik (larangan plaintext/MD5/SHA) | `bcryptjs` cost 10 (`$2b$10$`) terverifikasi di `security/access-tests.md` |
| **CWE-204 & OWASP ASVS V2.2.2** | Pesan galat dan waktu respons seragam anti-enumerasi akun | `DUMMY_BCRYPT_HASH` + `UNIFORM_LOGIN_ERROR` di `lib/auth/rateLimit.ts` |
| **NIST SP 800-63B & OWASP Secure Headers** | Siklus hidup sesi, timeout, pencabutan instan, & 6 header defensif | Tabel `sessions` (`Max-Age=14400`), `next.config.ts` (`CSP`, `X-Frame-Options`, dll.) |

---

## Pilar 7 — Ketahanan Insiden, *Blast-Radius Containment*, & Audit Forensik (*Kill-Switch* + Offline PWA + SIEM)

### Penjelasan Lengkap
Belajar dari insiden ransomware fasilitas kesehatan (*Change Healthcare* & *PDNS*), JagaMedis memadukan isolasi insiden cepat dengan kelangsungan pelayanan klinis:
- ***Ransomware Kill-Switch* (*Blast-Radius Containment*)**: Admin regulator dapat mengubah status faskes terdampak menjadi `QUARANTINED` melalui `PATCH /api/v1/faskes/[id]/quarantine`. Begitu aktif, server langsung memblokir seluruh pembuatan janji temu, penulisan RME, dan sinkronisasi outbox dari faskes tersebut (`403 Forbidden`), sementara faskes sehat lainnya tetap beroperasi normal.
- **Ketahanan Luring (*Offline-First* PWA)**: Saat jaringan faskes terputus, Service Worker (`public/sw.js`) dan IndexedDB (`resilio_offline_db` pada `lib/storage/indexedDb.ts`) memungkinkan dokter tetap mencatat pemeriksaan klinis dalam bentuk **ciphertext AES-256-GCM + HMAC-SHA256** lokal. Saat koneksi pulih dan faskes tidak dikarantina, antrean disinkronkan melalui `POST /api/v1/sync/outbox` yang memvalidasi IV non-statis dan integritas HMAC sebelum menulis ke PostgreSQL.
- **Audit Forensik & *Tamper-Evident Export***: Seluruh peristiwa penting (`LOGIN`, `VIEW_RME`, `WRITE_RME`, `IDOR_BLOCKED`, `HMAC_MISMATCH`, `BREAK_GLASS`, `REVOKE_CONSENT`, `QUARANTINE_FASKES`) direkam pada `security_audit_logs`. Pasien dapat meninjau riwayat akses datanya di `/pasien/audit-log`, sedangkan Admin memantau `/admin/siem-monitor` dan mengekspor log melalui `GET /api/v1/audit-logs` lengkap dengan **`integrityDigestSha256`**.

### Diagram Alur Pilar 7

```mermaid
flowchart TD
    A["Operasional Klinis Multi-Faskes"] --> B{"Kondisi Jaringan / Insiden Siber?"}
    B -->|"Internet Faskes Putus (Downtime)"| C["Mode Offline PWA (public/sw.js)"]
    C --> D["Enkripsi SOAP & Citra di Browser (HKDF + AES-GCM + HMAC)"]
    D --> E["Simpan ke IndexedDB (resilio_offline_db)"]
    E --> F["Koneksi Pulih -> POST /api/v1/sync/outbox"]
    B -->|"Indikasi Ransomware di Faskes X"| G["Admin Aktifkan Kill-Switch (PATCH /faskes/X/quarantine)"]
    G --> H["Status Faskes X = QUARANTINED + Log SIEM CRITICAL"]
    F --> I{"Cek Status Faskes & Verifikasi Kripto di Server"}
    H -.->|"Memblokir Faskes X"| I
    I -->|"Faskes QUARANTINED"| J["403 Forbidden: Blast Radius Terisolasi"]
    I -->|"HMAC / IV Tidak Valid"| K["422 Ditolak + Log SIEM HMAC_MISMATCH"]
    I -->|"Faskes ACTIVE & Kripto Sah"| L["Tersimpan ke PostgreSQL medical_records"]
    L --> M["GET /api/v1/audit-logs (Pasien Scoped / Admin SIEM + integrityDigestSha256)"]
```

### Standar Acuan & Regulasi Pilar 7
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **ISO 22301** | *Business Continuity Management* — layanan kritikal tetap jalan saat gangguan & pemulihan terverifikasi | Offline-First PWA (`sw.js`, `indexedDb.ts`) + `POST /api/v1/sync/outbox` + isolasi per-faskes |
| **ISO 27799** | Kontinuitas layanan kesehatan & pencatatan audit insiden klinis | *Kill-Switch* `QUARANTINED`, `security_audit_logs`, `/admin/siem-monitor` |
| **W3C PWA & IndexedDB API** | Web Manifest, Service Worker, penyimpanan asinkronus terstruktur & Blob biner | `public/{manifest.json,sw.js}`, `lib/storage/indexedDb.ts` |
| **UU PDP No. 27/2022 (Pasal 40 & 46)** | Transparansi rekam jejak pemrosesan & kesiapan pelaporan insiden 3x24 jam | `/pasien/audit-log`, `GET /api/v1/audit-logs` (`integrityDigestSha256`), `docs/sop/` |

---

## Pilar 8 — Hardening Infrastruktur, *Supply Chain Security*, & *Threat Modeling* Sejak Desain

### Penjelasan Lengkap
Keamanan aplikasi web tidak berdiri sendiri tanpa pengerasan sistem operasi host, isolasi container, manajemen kerentanan rantai pasok, serta pemodelan ancaman sejak awal:
- **Pemodelan Ancaman & Risiko Sejak Desain (`sec-0.1`)**: Sebelum pengerasan dilakukan, JagaMedis memetakan 14 aset (`asset-inventory.md`), DFD 4 *Trust Boundaries* (`dfd.md`), 16 ancaman STRIDE spesifik (`threat-model.md`), dan 5 risiko prioritas `RSK-01`..`RSK-05` (`risk-register.md`).
- **Hardening Host VM Ubuntu 22.04 LTS (`scripts/setup-vm.sh` & `scripts/harden-os.sh`)**: Menonaktifkan login root & autentikasi password SSH (`PermitRootLogin no`, `PasswordAuthentication no`), firewall UFW *default deny incoming*, pengerasan `sysctl`, `auditd`, `fail2ban` — terverifikasi menaikkan skor **Lynis 3.0.7 asli dari `58` menjadi `75`** (tanpa `skip-test`).
- **Hardening 3 Container Non-Root (`Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docker/nginx-unprivileged.conf`)**:
  - `gateway` (`nginxinc/nginx-unprivileged:alpine`, **UID 101**): Satu-satunya pintu masuk HTTP loopback lokal (`127.0.0.1:8080`), `server_tokens off`.
  - `app` (`node:24-alpine` multi-stage, **UID 1000 `USER node`**): `apk upgrade --no-cache`, `npm prune --omit=dev`, CLI `npm`/`npx`/`yarn` dihapus di image runner, `HEALTHCHECK` aktif, **port `3000` tidak dipublikasikan (`expose` internal saja)**.
  - `db` (`postgres:17-alpine`, **UID 70**): **port `5432` tidak dipublikasikan (`expose` internal saja)**, tanpa password hardcode (`${POSTGRES_PASSWORD:?}`).
  - Seluruh container menerapkan `cap_drop: ALL` dan `no-new-privileges:true`, serta `.dockerignore` mencegah `.env*` masuk ke build context.
- ***Supply Chain* & Pemindaian CVE (`sec-0.2`)**: Patching `next@^16.4.5` & overrides (`cross-spawn`, `effect`, `sharp`) menurunkan hasil scan **Trivy v0.76.2 dari 642 CVE (13 CRITICAL) menjadi 0 CVE total**, dilengkapi **SBOM CycloneDX 1.7 (237 komponen)** di `security/sbom.cdx.json`.

### Diagram Alur Pilar 8

```mermaid
flowchart LR
    subgraph DESIGN["Tahap Desain & Supply Chain Gate"]
        D1["Threat Modeling STRIDE + 4 Trust Boundaries (docs/KKS/Security/)"]
        D2["Multi-Stage Dockerfile (node:24-alpine, prune devDeps, strip npm/yarn, .dockerignore)"]
        D3["Trivy Scan (0 CVE) + SBOM CycloneDX 1.7 (237 Komponen)"]
        D1 --> D2 --> D3
    end

    subgraph VM["Host VM Ubuntu 22.04 LTS (jagamedis-vm — Lynis 58 -> 75)"]
        V1["SSH Key-Only (PermitRootLogin no) + UFW Default Deny + auditd/fail2ban"]
        subgraph NET["Docker Internal Network (resilio_internal_net — cap_drop ALL, no-new-privileges)"]
            GW["Container gateway: nginx-unprivileged UID 101 (Bind 127.0.0.1:8080)"]
            APP["Container app: Next.js UID 1000 (expose 3000 saja + HEALTHCHECK)"]
            DB["Container db: PostgreSQL 17 UID 70 (expose 5432 saja + Volume pgdata_secure)"]
            GW --> APP --> DB
        end
    end

    D3 -->|"Deploy Citra Terverifikasi (jagamedis:sec-0.2)"| APP
```

### Standar Acuan & Regulasi Pilar 8
| Standar / Regulasi | Klausul / Prinsip yang Diacu | Implementasi di JagaMedis |
| :--- | :--- | :--- |
| **Microsoft SDL STRIDE & NIST SP 800-154** | Pemodelan ancaman berbasis DFD & *Trust Boundaries* | `docs/KKS/Security/{asset-inventory,dfd,threat-model,risk-register}.md` |
| **ISO/IEC 27001:2022, ISO/IEC 27005:2022, & NIST SP 800-30** | Inventaris aset, klasifikasi informasi, & penilaian risiko $L \times I$ | 14 aset (`AST-01`..`AST-14`), 5 risiko prioritas (`RSK-01`..`RSK-05`) |
| **CIS Ubuntu Linux Benchmark & Peraturan BSSN No. 4/2021** | Hardening OS server SPBE (SSH key-only, UFW, audit, Lynis $\ge 70$) | `scripts/harden-os.sh`, `security/lynis-{before,after}.txt` (`58 -> 75`) |
| **CIS Docker Benchmark** | Non-root container, `cap_drop: ALL`, `no-new-privileges`, tanpa publikasi port internal | `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `./scripts/verify-hardening.sh` |
| **CycloneDX v1.7 & NTIA SBOM** | Transparansi komponen rantai pasok & manajemen kerentanan 0 CRITICAL | `security/image-scan-{before,after}.txt` (0 CVE), `security/sbom.cdx.json` (237 komponen) |
| **CISA Secure by Design Principles** | *Take Ownership of Security Outcomes*, *Radical Transparency*, *Secure Defaults* | Seluruh 8 pilar + dokumentasi jujur keterbatasan & peta jalan hardening |

---

## Matriks Keterlacakan 8 Pilar *Secure by Design*

| No | Pilar *Secure by Design* | Berkas Implementasi Utama | Verifikasi Otomatis | Rencana Peningkatan Lanjutan |
| :-: | :--- | :--- | :--- | :--- |
| **1** | Zero-Knowledge & Kriptografi Klien | `lib/crypto/{hex,hkdf,aes,hmac}.ts`, `features/medical-records/crypto-service.ts` | `tests/crypto.test.ts` (**11/11**), `tests/phase1-security-crypto.test.ts` | Key Wrapping `Argon2id`/`PBKDF2` + X25519 (`P-10`), strip plaintext summary (`P-07`) |
| **2** | 4-Role RBAC, Consent & Anti-BOLA | `proxy.ts`, `features/auth/guard.ts`, `lib/api/auth.ts`, `app/api/v1/*` | `tests/access-control.test.ts` (**20/20**), `tests/api-v1-phase-b.test.ts` (**8/8**) | Cek encounter di outbox sync, batas 5x PIN 6-digit, cek `VERIFIED` di guard |
| **3** | *Fail-Closed*, Zod v4 & RFC 9457 | `lib/api/problem.ts`, `lib/validations/*`, `lib/validations/api/*` | `tests/validations.test.ts` (**19/19**), `tests/v035-rest-api-v1.test.ts` (**19/19**) | Pengujian kontrak otomatis via CI (`P-13`) |
| **4** | Isolasi Client vs Server (3-Tier) | `import "server-only"`, `lib/client/session.ts`, `prisma/fixtures/demo-users.ts` | `npx tsc --noEmit`, `tests/phase4-ui-a11y-devops.test.ts` (**5/5**) | Hapus `encryptionKeyHex` dari `UserSession` / `localStorage` |
| **5** | Immutability & Retensi Medikolegal | `prisma/schema.prisma`, `app/api/v1/medical-records/[id]/*`, `addendum-actions.ts` | `tests/transaction.test.ts`, `tests/api-v1-phase-b.test.ts` (`405`) | Interoperabilitas HL7 FHIR R4 / SATUSEHAT (`P-11`) |
| **6** | Autentikasi Berlapis & Anti-Enumerasi | `lib/auth.ts`, `lib/auth/{better-auth-session,rateLimit}.ts`, `lib/api/services/session-service.ts`, `next.config.ts` | `tests/v034-auth-hardening-ux.test.ts`, `tests/api-v1-phase-b.test.ts` (`429`), `tests/api/akses-item.test.ts` | Redis/Nginx rate limit, CSP Nonce, MFA TOTP/Email OTP (`P-08b` via plugin Better Auth) |
| **7** | Kill-Switch, Offline PWA & SIEM | `public/sw.js`, `lib/storage/indexedDb.ts`, `outbox-sync-service.ts`, `/api/v1/audit-logs` | `tests/phase2-end-to-end.test.ts`, `tests/phase3-architecture-pwa.test.ts` | Hash-chain `security_audit_logs`, auto-wipe IndexedDB + idle timeout, SIEM eksternal *out-of-band* (`SIEM-OPT`) |
| **8** | Hardening VM, Container & Supply Chain | `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `scripts/harden-os.sh`, `security/*` | `./scripts/verify-hardening.sh` (**5/5 pilar PASS**) | TLS 1.3 HTTPS + HSTS di reverse proxy (`VPS-01`), GitHub Actions DevSecOps CI (`P-13`) |

> Rincian risiko tersisa dan urutan gelombang implementasi perbaikan lanjutan terdokumentasi terpisah di [docs/perencanaan/rencana-hardening-keamanan-dan-siem.md](../../perencanaan/rencana-hardening-keamanan-dan-siem.md).

---

## Bagian 9 — Perencanaan Perubahan (*To-Be*), Pembandingan *As-Is* vs *To-Be*, & Proyeksi Hasil

> **Status Bagian Ini: PERENCANAAN / TENTATIF (Belum Diimplementasikan pada `v0.3.6`)**
> Bagian ini menghubungkan langsung 8 Pilar *Secure by Design* yang sudah berjalan pada `v0.3.6` (**Kondisi Saat Ini / *As-Is***) dengan rancangan perbaikan kerentanan dan integrasi SIEM eksternal di [rencana-hardening-keamanan-dan-siem.md](../../perencanaan/rencana-hardening-keamanan-dan-siem.md) (**Target Perencanaan / *To-Be***), sehingga terlihat jelas perubahan alur dan hasil keamanannya bila diimplementasikan.

### 9.1 Diagram Alur Perencanaan End-to-End (*To-Be Secure by Design*)

Diagram berikut memperlihatkan bentuk utuh alur keamanan JagaMedis jika seluruh perencanaan (Gelombang 1–3 + `SIEM-OPT`) diterapkan di atas fondasi `v0.3.6`:

```mermaid
flowchart TD
    subgraph BROWSER["TB-1 / TB-2: Browser & PWA (Untrusted Client)"]
        B1["Passphrase Pasien -> Argon2id / PBKDF2 Key Unwrapping (BARU)"]
        B2["CryptoKey extractable:false di RAM (Zero localStorage Key) (BARU)"]
        B3["Idle Timeout 15 Menit -> Zeroize RAM + Wipe Cache IndexedDB (BARU)"]
        B1 --> B2
        B2 -.-> B3
    end

    subgraph EDGE["TB-2 -> TB-3: Nginx Gateway Non-Root (UID 101)"]
        E1["Terminasi HTTPS TLS 1.3 + HSTS (BARU)"]
        E2["Rate Limit Edge limit_req_zone Berbasis $remote_addr Tepercaya (BARU)"]
        E1 --> E2
    end

    subgraph APP["TB-3: Next.js App Non-Root (UID 1000)"]
        A1["proxy.ts: Perimeter Cookie + CSPRNG CSP Nonce (Tanpa unsafe-inline) (DITINGKATKAN)"]
        A2["Login Pipeline: Redis/DB Rate Limit + Bcrypt + MFA TOTP/OTP (nakes/staf/admin) (DITINGKATKAN)"]
        A3["Session Store Fail-Closed: Token 256-bit -> Simpan SHA-256 Hash di DB (DITINGKATKAN)"]
        A4["Guard Server: Cek DB Revocation + Status VERIFIED + RBAC + BOLA + Karantina (DITINGKATKAN)"]
        A5["Assign DPJP: PIN 6-Digit Hashed + Batas Maks. 5x Gagal (DITINGKATKAN)"]
        A6["Outbox Sync: Wajib Cek ActiveEncounter/AccessGrant + Zero Server Decryption (DITINGKATKAN)"]
        A1 --> A2 --> A3 --> A4
        A4 --> A5
        A4 --> A6
    end

    subgraph DATA["TB-4: PostgreSQL 17 Internal (UID 70) + SIEM Out-of-Band"]
        D1["patients.wrapped_key + medical_records (Tanpa diagnosisShort/vitalSignsTrend Plaintext) (DITINGKATKAN)"]
        D2["security_audit_logs Berantai Hash (prevHash -> entryHash) (BARU)"]
        D3["Structured JSON Audit Emitter (stdout / siem.jsonl) (BARU)"]
        D4["SIEM Eksternal Out-of-Band: Wazuh Agent (FIM+SCA+JSON Rules) atau Grafana Loki (OPSIONAL)"]
        D2 --> D3 --> D4
    end

    BROWSER -->|"HTTPS TLS 1.3 + Cookie HttpOnly Secure"| EDGE
    EDGE --> APP
    A4 --> D1
    A5 --> D2
    A6 --> D1
    A6 --> D2
```

---

### 9.2 Diagram Pembanding Alur per Domain Kritis (*As-Is* vs *To-Be*)

#### A. Perubahan Alur Manajemen Kunci & Privasi Data (Menutup Kerentanan 1 & 5 — Pilar 1 & 4)

```mermaid
flowchart LR
    subgraph ASIS["Saat Ini (As-Is v0.3.6)"]
        K1["DB patients.encryption_key_hex (Mentah)"] --> K2["Login -> Masuk UserSession & localStorage"]
        K2 --> K3["Enkripsi SOAP (diagnosisShort & vitalSignsTrend masih plaintext di DB)"]
        K3 --> K4["Server baca encryptionKeyHex saat sync outbox"]
    end

    subgraph TOBE["Perencanaan Target (To-Be P-07 & P-10)"]
        T1["DB patients.wrapped_key (Terbungkus Passphrase Argon2id/PBKDF2)"] --> T2["Unwrap di Browser -> CryptoKey extractable:false di RAM Saja"]
        T2 --> T3["Seluruh SOAP + diagnosisShort + vitalSignsTrend masuk AEAD Ciphertext"]
        T3 --> T4["Delegasi ke Dokter via X25519/ECDH + Server Sync Tanpa Kunci Dekripsi"]
        T2 --> T5["Logout / Idle 15m -> Zeroize RAM + Wipe Cache IndexedDB"]
    end

    ASIS -.->|"Evolusi ke True Zero-Knowledge"| TOBE
```

**Penjelasan Perubahan**:
- Menghapus paparan kunci simetris pasien di basis data (`encryption_key_hex`) maupun di penyimpanan peramban (`localStorage`), sekaligus memindahkan ringkasan diagnosis dan tanda vital plaintext ke dalam `encryptedPayload`.
- **Hasil jika diimplementasikan**: Sistem naik kelas dari *application-level encryption* menjadi ***True Zero-Knowledge***. Bahkan jika terjadi *full database dump* PostgreSQL atau serangan pencurian penyimpanan lokal, isi penyakit pasien maupun kunci dekripsinya tidak dapat dibaca penyerang.

#### B. Perubahan Alur Autentikasi, Sesi, CSP, & Otorisasi Klinis (Menutup Kerentanan 2, 3, & 4 — Pilar 2 & 6)

```mermaid
flowchart LR
    subgraph ASIS2["Saat Ini (As-Is v0.3.6)"]
        U1["CSP next.config.ts (unsafe-inline & unsafe-eval)"] --> U2["Rate Limit Map RAM + X-Forwarded-For Mentah"]
        U2 --> U3["Token UUID 122-bit Mentah di DB + L1 Cache RAM + Fail-Open"]
        U3 --> U4["Outbox fallback FAS-01 tanpa cek encounter + PIN 6-digit tanpa limit 5x"]
    end

    subgraph TOBE2["Perencanaan Target (To-Be Gelombang 1 & 2)"]
        V1["CSP Nonce CSPRNG per Request di proxy.ts (Tanpa unsafe-inline/eval)"] --> V2["Rate Limit Nginx ($remote_addr) + Redis/PostgreSQL Terdistribusi"]
        V2 --> V3["MFA TOTP/OTP (nakes/staf/admin) + Token 256-bit SHA-256 Hash (Fail-Closed)"]
        V3 --> V4["Guard Wajib VERIFIED + Cek Encounter Outbox + Limit 5x PIN Hashed"]
    end

    ASIS2 -.->|"Evolusi Defense-in-Depth Auth & RBAC"| TOBE2
```

**Penjelasan Perubahan**:
- Mengganti proteksi yang masih bergantung pada memori proses tunggal (L1 cache sesi, rate limiter `Map` RAM) dan konfigurasi longgar (`unsafe-inline`, fallback `FAS-01`, PIN tanpa batas percobaan) dengan mekanisme kriptografis, terdistribusi, dan *Fail-Closed*.
- **Hasil jika diimplementasikan**: Pencabutan sesi admin/logout berlaku seketika (*real-time*) di semua replika server, token aktif tetap aman walau tabel `sessions` bocor (*read-only SQLi*), serangan XSS inline diblokir browser via CSP Nonce, *brute-force* PIN 6-digit maupun bypass `PENDING` tertutup total, dan akun `nakes`/`staf`/`admin` terlindungi MFA standar **NIST SP 800-63B AAL2**.

#### C. Perubahan Alur Audit Forensik, Transport, & SIEM Hybrid (Menutup Kerentanan 6 + `SIEM-OPT` — Pilar 7 & 8)

```mermaid
flowchart LR
    subgraph ASIS3["Saat Ini (As-Is v0.3.6)"]
        L1["Gateway Nginx HTTP 8080 (Loopback Lokal)"] --> L2["App Menulis security_audit_logs (1 DB Tanpa Hash Chain)"]
        L2 --> L3["Admin Memantau /admin/siem-monitor + Ekspor SHA-256 per Respons"]
    end

    subgraph TOBE3["Perencanaan Target (To-Be TLS + Hash-Chain + SIEM-OPT)"]
        M1["Gateway Nginx HTTPS TLS 1.3 + HSTS"] --> M2["security_audit_logs Berantai Hash (prevHash -> entryHash)"]
        M2 --> M3["Peran admin Tetap Aktif (e-KYC/KYD, Faskes, Kill-Switch, Audit UI)"]
        M2 --> M4["Structured JSON Emitter -> Wazuh Agent (FIM+SCA+Rules) atau Grafana Loki"]
    end

    ASIS3 -.->|"Evolusi Tamper-Evident & Out-of-Band SIEM"| TOBE3
```

**Penjelasan Perubahan**:
- Mempertahankan peran `admin` untuk seluruh tugas tata kelola klinis/regulasi sambil menambahkan rantai hash forensik antar-baris dan pancaran log JSON *out-of-band* yang dapat dibaca **Wazuh Agent** (atau **Grafana Loki** untuk host ber-RAM ringan).
- **Hasil jika diimplementasikan**: Pemantauan keamanan mencakup **seluruh lapisan** (OS VM Ubuntu, container Nginx/Next.js/PostgreSQL, dan event klinis aplikasi); penghapusan/rekayasa 1 baris log di database langsung terdeteksi oleh *hash chain* maupun salinan log di SIEM eksternal.

---

### 9.3 Tabel Pembanding Terstruktur (*As-Is* `v0.3.6` vs *To-Be* Perencanaan)

| Pilar | Aspek Keamanan | Kondisi Saat Ini & Apa yang Bisa Terjadi (*As-Is `v0.3.6`*) | Rencana Perubahan (*To-Be*) | Alasan Perubahan | Hasil & Dampak Jika Diimplementasikan |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1 & 4** | Penyimpanan Kunci Pasien | `patients.encryption_key_hex` mentah di DB & `localStorage`; jika terjadi *DB dump* atau XSS, penyerang langsung bisa mendekripsi seluruh RME | Key Wrapping `Argon2id`/`PBKDF2` + `CryptoKey (extractable:false)` di RAM + `X25519/ECDH` DPJP | Memenuhi *True Zero-Knowledge* & perlindungan Data Pribadi Spesifik (`RSK-02`, `UU PDP Pasal 4 & 35`) | Naik ke ***True Zero-Knowledge***; *DB dump* maupun pembacaan `localStorage` tidak dapat mendekripsi RME |
| **1** | Metadata Klinis DB | `diagnosisShort` & `vitalSignsTrend` masih plaintext di `medical_records`; kebocoran DB tetap membuka riwayat penyakit pasien | Enkripsi penuh ke dalam `encryptedPayload` AES-256-GCM (`P-07`) | Asas minimisasi data & pencegahan kebocoran diagnosis sensitif (`UU PDP Pasal 4`) | DB hanya menyimpan kode indeks minimal; privasi diagnosis & vital pasien terlindungi penuh |
| **2** | Otorisasi Outbox, PIN 6-Digit, & Akun `PENDING` | Fallback `FAS-01` tanpa cek encounter di outbox (rawan *cross-patient injection*); PIN 6-digit plaintext tanpa limit (rawan *brute-force*); akun `PENDING` rawan bypass API | Wajib cek encounter/grant di outbox (hapus fallback); limit 5x salah + hash PIN; `requireVerified: true` di guard | Menutup jalan pintas otorisasi non-UI sesuai **OWASP A01:2025 (*Broken Access Control*)** | Zero celah eskalasi lintas pasien/faskes pada sync luring, *brute-force* PIN berhenti di percobaan ke-5, akun `PENDING` terkunci |
| **6** | Proteksi XSS (CSP) | `script-src 'self' 'unsafe-inline' 'unsafe-eval'` di `next.config.ts`; jika ada XSS, skrip jahat tetap dieksekusi browser | CSPRNG `nonce` per request di `proxy.ts` + hapus `'unsafe-eval'` produksi | `'unsafe-inline'` melumpuhkan pertahanan utama CSP terhadap XSS (**OWASP A05 / CWE-79**) | Browser secara native memblokir seluruh skrip injeksi tak ber-nonce |
| **6** | Sesi, Rate Limit, & MFA | UUID 122-bit mentah + L1 cache RAM + *fail-open* DB (*read-only SQLi* -> bajak sesi, *revocation lag*); `Map` RAM rate limiter (*XFF spoofing*/hilang restart); tanpa MFA | Token 256-bit + simpan SHA-256 hash (*Fail-Closed*); Redis/PostgreSQL + Nginx rate limit; MFA TOTP/OTP (`P-08b`) | Memenuhi **OWASP A07:2025** & **NIST SP 800-63B (AAL2)** untuk melindungi akun klinis kritis | Token di DB tak bisa dipakai membajak sesi, *revocation* instan di semua replika, rate limit kebal spoofing, autentikasi 2 faktor **AAL2** |
| **7** | Audit Forensik & Cache Offline | `security_audit_logs` 1 DB tanpa hash-chain (penghapusan baris tak terdeteksi); cache IndexedDB tertinggal di komputer poli bersama | Hash-chain (`prevHash -> entryHash`) + auto-idle timeout 15m + wipe `cached_active_patients` | Menjamin bukti forensik *tamper-evident* (**UU ITE & UU PDP Pasal 46**) & privasi *shared workstation* (**ISO 27799**) | Rekayasa 1 baris log memutus rantai hash & stasiun kerja bersama otomatis bersih dari cache pasien |
| **7 & 8** | Transport & SIEM Eksternal | HTTP 8080 lokal (rentan MITM di LAN/VPS); SIEM hanya di `/admin/siem-monitor` sehingga buta serangan OS/VM/Nginx & satu DB dengan aplikasi | HTTPS TLS 1.3 + HSTS (`VPS-01`) + JSON Emitter ke **Wazuh** / **Loki** (`SIEM-OPT`), sambil tetap mempertahankan peran `admin` | Melindungi *data in-transit* & memisahkan *business control plane* dari telemetri keamanan *out-of-band* | Komunikasi jaringan terenkripsi penuh + korelasi ancaman lintas layer (OS VM + Nginx + Next.js + event klinis) yang *tamper-resistant* |

---

### 9.4 Proyeksi Dampak per Gelombang Implementasi

Jika perencanaan pada [rencana-hardening-keamanan-dan-siem.md](../../perencanaan/rencana-hardening-keamanan-dan-siem.md) dijalankan bertahap:
1. **Pasca Gelombang 1 (*Quick Wins* — Risiko Operasional Rendah)**:
   - Seluruh celah otorisasi kritis (`outbox-sync`, PIN 6-digit, akun `PENDING`), penyimpanan token sesi mentah, *fail-open* `sessionStore.ts`, dan eksposur `encryptionKeyHex` di `localStorage` langsung tertutup tanpa mengubah alur demonstrasi antarmuka.
   - Risiko residual `RSK-01` (BOLA/IDOR) dan `RSK-03` (Pembajakan Sesi) turun ke tingkat **Rendah (*Low*)**.
2. **Pasca Gelombang 2 (Tahap B — Kepatuhan Produksi Klinis)**:
   - CSP Nonce, MFA `nakes`/`staf`/`admin`, eliminasi plaintext `diagnosisShort`/`vitalSignsTrend`, *hash-chain* audit log, dan *idle auto-wipe* IndexedDB menjadikan aplikasi memenuhi seluruh tolok ukur **OWASP ASVS Level 2**, **NIST SP 800-63B AAL2**, dan **UU PDP Pasal 4 & 46**.
3. **Pasca Gelombang 3 (Tahap C & `SIEM-OPT` — Kesiapan Enterprise & *True Zero-Knowledge*)**:
   - Key Wrapping `Argon2id`/`PBKDF2` + ECDH/X25519 menghilangkan ketergantungan kunci di database secara total (`RSK-02` turun ke **Rendah**), TLS 1.3 mengamankan *data in-transit* di jaringan publik/VPS, dan integrasi **Wazuh** (atau **Grafana Loki**) memberikan visibilitas SIEM/FIM/SCA *out-of-band* lintas VM, Container, dan Aplikasi tanpa menghapus peran tata kelola `admin`.

