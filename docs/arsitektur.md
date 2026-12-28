# Arsitektur Sistem & Kontrak Antarmuka Terpadu — JagaMedis (`v1.0`)

> **Metadata Dokumen (PAW F3 & Integrasi 3 Mata Kuliah)**
> - **Produk**: JagaMedis — Cryptographic Offline-First Hospital Information System (HIS) & Electronic Medical Record (RME)
> - **Pengembang**: Michael Alexander Newton (NIM: `105224017`)
> - **Versi Arsitektur**: `v1.0` *(mencerminkan struktur final pasca-Fase 0 `R1.5 + Opsi 1` & Fase 1 `H1`)*
> - **Keputusan Arsitektur Rinci**: [KEPUTUSAN.md](../KEPUTUSAN.md) (`ADR-01` s.d. `ADR-26`) & [docs/perubahan/refactor-solid-v1.0.md](./perubahan/refactor-solid-v1.0.md)

---

## 1. Gambaran Umum & Topologi Sistem

JagaMedis menyatukan **Aplikasi Web Full-Stack (PAW)**, **Kriptografi Terapan (AEAD + HKDF + Ed25519)**, dan **Keamanan Komputasi & Siber (RBAC + Anti-IDOR + SIEM + Hardening Container/TLS)** dalam satu arsitektur berlapis berprinsip *Zero-Knowledge Storage* dan *Defense in Depth*:

```mermaid
flowchart TB
    subgraph TB1["Zona Klien / Peramban (Untrusted UI — TB-2)"]
        UI["Next.js App Router UI (4 Peran: Pasien, Staf, Nakes, Admin)"]
        WEBCRYPTO["W3C Web Crypto API (HKDF-SHA256, AES-256-GCM+AAD, HMAC-SHA256)"]
        PWA["Service Worker (public/sw.js) & IndexedDB (resilio_offline_db)"]
        UI <--> WEBCRYPTO
        UI <--> PWA
    end

    subgraph TB2["Batas Jaringan & TLS (TB-1)"]
        EDGE["Vercel HTTPS Edge (D1 Publik) / Nginx Unprivileged TLS 1.2-1.3 + HSTS (Docker :8443)"]
        PROXY["proxy.ts — Optimistic Cookie Guard (better-auth.session_token)"]
        EDGE --> PROXY
    end

    subgraph TB3["Server Aplikasi Next.js 16.5.3 (Trusted Compute — server-only)"]
        APP["app/ Thin Routes & 41 API Route Handlers (36 /api/v1/* + 5 /api/*)"]
        FEAT["features/ — 12 Domain Modular (100% <= 350 LOC)"]
        HANDLERS["lib/api/handlers/ — 60 Handler (1 Metode HTTP = 1 Berkas, RFC 9457)"]
        AUTH["Better Auth 1.7.31 (bcryptjs $2b$10$, TTL 4 Jam) + Rate Limit + Guard"]
        CRYPTO_SRV["lib/crypto/ — Ed25519 RFC 8032 & HKDF+AES-GCM Key Wrapping (KEK)"]
        SIEM["lib/audit/siem-emitter.ts — Structured UTC JSON SIEM + Redaksi Rahasia"]
        APP --> FEAT
        APP --> HANDLERS
        FEAT --> AUTH
        HANDLERS --> AUTH
        FEAT --> CRYPTO_SRV
        HANDLERS --> CRYPTO_SRV
        FEAT --> SIEM
        HANDLERS --> SIEM
    end

    subgraph TB4["Persistensi & Layanan Eksternal (TB-3)"]
        DB[("PostgreSQL 17 + Prisma 7 (21 Model, 17 Enum, onDelete: Restrict)")]
        METEO["Open-Meteo Weather API (Server-Only Proxy + Timeout & Fallback)"]
        DETECT["security/detection/ — 4-Rule SIEM Engine & IR Playbooks PB-01..03"]
    end

    UI -- "HTTPS / TLS 1.3 + Cookie HttpOnly" --> EDGE
    PROXY --> APP
    FEAT --> DB
    HANDLERS --> DB
    AUTH --> DB
    HANDLERS --> METEO
    SIEM --> DETECT
```

---

## 2. Arsitektur Folder Modular (`R1.5 + Opsi 1`) & Batas 3-Lapisan

Pasca-Fase 0 (`29 Des 2026`), seluruh basis kode menerapkan pemisahan tanggung jawab (*SOLID*) secara konsisten: **0 berkas kode `> 500 LOC`**, **100% berkas `features/` `<= 350 LOC`**, dan **0 impor `@/lib/db/mockData`** di kode produksi.

| Direktori | Peran Arsitektural | Contoh Isi Aktual |
| :--- | :--- | :--- |
| **`app/`** | **Peta rute URL, layout, error/loading boundary, & pintu masuk API**. Seluruh halaman interaktif di `app/(auth)/` & `app/(dashboard)/` adalah *thin route delegates* (7–66 LOC) atau *Server Component shell* (`<Suspense>` + `await connection()`). | `app/(auth)/login/page.tsx`, `app/(dashboard)/pasien/faskes/page.tsx`, `app/api/v1/**/route.ts` (36 berkas thin re-export) |
| **`features/`** | **12 domain bisnis modular** berisi Server Actions (`"use server"`), query server (`queries.ts`), kebijakan domain murni (`key-policy.ts`), custom hooks (`use*.ts`), view-model lokal (`types.ts`), dan komponen workspace. | `auth`, `appointments`, `medical-records`, `referrals`, `keys`, `consent`, `audit`, `faskes`, `triage`, `tickets`, `dashboard`, `admin` |
| **`components/`** | **Komponen UI reusable lintas-domain** (tanpa logika bisnis & tanpa emoji kasual; 100% SVG monokrom). | `components/ui/` (`Modal`, `ConfirmModal`, `ToastBanner`, `Breadcrumb`, `Skeleton`, `Icons`), `components/shared/` (`RoleNav` + `nav-config.ts`, `KartuCuaca`, `PwaRegistrar`), `components/clinical/` (`print/*`, `calendar/*`, `SignatureVerificationBadge`, `VitalSignsTrendChart`) |
| **`lib/`** | **Infrastruktur inti & kontrak bersama** dengan batas compile-time 3-tier. | `lib/types/*` (tipe entitas lintas-domain), `lib/crypto/*` (isomorfik Web Crypto), `lib/api/{handlers/**,openapi/*,auth,problem}`, `lib/auth/*`, `lib/db/{prisma,prisma-client}`, `lib/audit/siem-emitter.ts`, `lib/validations/*`, `lib/actions/*` (fasad re-export tipis) |
| **`prisma/`** | Skema relasional, migrasi deterministik, & fixture data sintetis. | `schema.prisma` (21 model, 17 enum), `migrations/`, `seed.ts`, `seed-uji.ts`, `fixtures/{demo-users,seed-master,seed-clinical,seed-admin}.ts` |
| **`security/` & `.github/`** | Artefak keamanan KKS, deteksi SIEM, playbook IR, & CI/CD. | `security/detection/*`, `security/playbooks/PB-01..03.md`, `.github/workflows/ci.yml` (4 job) |

### Pemisahan Batas Compile-Time 3-Tier
1. **Server-Only (`import "server-only"`, `"use server"`, `app/api/**`)**: `lib/db/prisma.ts`, `lib/auth.ts`, `lib/dal.ts`, `lib/auth/{better-auth-session,rateLimit}.ts`, `lib/api/{auth,problem,openapi/*,handlers/**,services/*}`, `lib/layanan/{faskes,item}.ts`, `lib/audit/siem-emitter.ts`, `features/auth/guard.ts`, `features/*/queries.ts`.
2. **Client-Only (`"use client"`)**: `lib/client/session.ts`, `lib/storage/indexedDb.ts`, `components/**`, workspace & hook di `features/**`. Tidak memuat rahasia server, KEK, atau koneksi database.
3. **Isomorphic Shared**: `lib/types/*`, `lib/auth/{types,demoConfig}.ts`, `lib/otorisasi.ts`, `lib/crypto/{hex,hkdf,hmac,aes-text,aes-binary,pem,canonical-payload,ed25519,key-wrapping,index}.ts`, `features/keys/key-policy.ts`, `lib/validations/*`.

---

## 3. Kontrak Antarmuka Antar-Komponen (Web PAW <-> Kriptografi <-> KKS)

Bagian ini mendefinisikan batas tanggung jawab dan kontrak pertukaran data antara ketiga komponen mata kuliah agar integrasi dapat diaudit secara terukur:

| Antarmuka Integrasi | Pihak Pemanggil -> Penyedia | Kontrak Input / Output | Invarian Keamanan & Perilaku *Fail-Closed* |
| :--- | :--- | :--- | :--- |
| **INT-01: Autentikasi & Otorisasi Server** | `app/api/v1/*` & `features/*/actions.ts` -> `lib/api/auth.ts`, `features/auth/guard.ts`, `lib/auth.ts` | Input: Cookie `better-auth.session_token` + `allowedRoles` + `targetPatientId`/`resourceOwnerId`.<br>Output: `SessionContext` terverifikasi dari tabel `sessions` PostgreSQL atau respons RFC 9457 (`401`/`403`/`404`). | `proxy.ts` hanya gerbang optimistik; setiap Server Action & API memvalidasi ulang sesi DB, peran, kepemilikan, serta izin `AccessGrant`/PIN. Pelanggaran menulis `IDOR_BLOCKED` ke `SecurityAuditLog` & SIEM UTC. |
| **INT-02: Enkripsi & Dekripsi RME/Citra (Zero-Knowledge)** | `features/medical-records/*` -> `features/medical-records/crypto-service.ts` -> `lib/crypto/{hkdf,aes-text,aes-binary,hmac,hex}.ts` | Input: Objek SOAP / `ArrayBuffer` citra, `masterKeyHex` (64 hex), konteks `{ patientId, recordId, version }`.<br>Output: `{ encryptedPayload, ivHex, hmacDigest }` terikat `AAD` (`PATIENT:id\|RECORD:id\|V:v`). | Validasi hex ketat (`isValidHex`, nol koersi `NaN -> 0x00`); `HKDF-SHA256` memisahkan `encKey` & `macKey` (`extractable: false`); verifikasi HMAC memakai `crypto.subtle.verify("HMAC", ...)` sebelum dekripsi; modifikasi 1 bit ditolak (`HMAC_MISMATCH` / `AES_GCM_ERROR`) tanpa mengembalikan plaintext parsial. |
| **INT-03: Tanda Tangan Digital `Ed25519` & Key Wrapping** | `features/medical-records/*` & `features/referrals/*` -> `features/keys/signing-service.ts` -> `lib/crypto/{ed25519,key-wrapping,canonical-payload}.ts` | Input: Payload kanonikal (`JAGAMEDIS-RME-SIG-V1\|...` atau `JAGAMEDIS-REF-SIG-V1\|...`), `doctorId`, & `SIGNING_KEY_WRAP_SECRET` (env server 64 hex).<br>Output: `{ signatureHex (128 hex), signingKeyId, signatureAlgorithm: "Ed25519", signedAt }` + evaluasi status kunci (`evaluateSigningKeyLifecycle`). | Kunci privat `Ed25519` dibungkus `HKDF + AES-256-GCM + AAD(doctorId, keyId)` sebelum disimpan di `doctor_signing_keys` dan tidak pernah dikirim ke browser. Kunci berstatus `REVOKED` ditolak; `COMPROMISED` menolak tanda tangan pasca-`compromisedAt`; *cross-protocol replay* RME <-> Rujukan gagal karena *domain separator*. |
| **INT-04: Sinkronisasi Offline PWA & Kill-Switch** | `features/medical-records/offline-sync/*` -> `POST /api/v1/sync/outbox` (`lib/api/services/outbox-sync-service.ts`) | Input: Paket RME terenkripsi dari IndexedDB (`resilio_offline_db`) + cookie sesi dokter.<br>Output: `201 Created` atau RFC 9457 (`401`/`403`/`422`/`423`). | Server menolak sinkronisasi jika faskes berstatus `QUARANTINED` (*Kill-Switch*), jika `AccessGrant` tidak aktif, atau jika integritas payload/HMAC gagal (mencatat `HMAC_MISMATCH` ke SIEM). |
| **INT-05: Telemetri SIEM & Deteksi Insiden** | `features/auth/guard.ts`, `lib/audit-log.ts`, `lib/api/handlers/**` -> `lib/audit/siem-emitter.ts` -> `security/detection/evaluate-logs.mjs` | Input: Event keamanan (`actorId`, `role`, `action`, `resource`, `severity`, `ipAddress`, `detail`).<br>Output: Baris tabel `security_audit_logs` + keluaran JSON terstruktur UTC (`ISO-8601 Z`) dengan redaksi otomatis field rahasia. | Field sensitif (`password`, `token`, `secret`, `privateKey`, `encryptionKey`) otomatis disamarkan (`[REDACTED]`). Empat aturan deteksi (`RULE-01` Brute-Force, `RULE-02` BOLA/IDOR, `RULE-03` Crypto Tampering, `RULE-04` Break-Glass/Key Compromise) terhubung langsung ke playbook `PB-01..03`. |
| **INT-06: Integrasi Eksternal Tahan Gangguan** | `components/shared/KartuCuaca.tsx` & `GET /api/v1/cuaca` -> `lib/eksternal/cuaca.ts` -> Open-Meteo API | Input: Koordinat default kampus / query tervalidasi.<br>Output: DTO suhu/cuaca atau pesan *fallback* ramah tanpa menjatuhkan render halaman. | Dijalankan *server-only* di dalam `<Suspense>` (Cache Components `connection()`), dibatasi *timeout* `AbortController`, dan menggunakan `Cache-Control: no-store`. |

---

## 4. Strategi Rendering, API, & Basis Data

1. **Next.js 16.5.3 App Router + Cache Components**:
   - Halaman statis publik (`/`, `/login`, `/register/*`) diprerender untuk pemuatan awal cepat.
   - Halaman berdata dinamis server (`/beranda`, `/pasien`, `/nakes`, `/pasien/faskes`) menggunakan *Partial Prerender* (`<Suspense>` + `await connection()`) agar tidak memblokir build tanpa database sekaligus menjaga kesegaran data.
   - Rute dinamis tidak valid (mis. `/pasien/faskes/ID-INVALID`) ditangani oleh status *in-dashboard not-found* sehingga sesi pengguna dan kerangka dashboard tetap utuh.
2. **REST API v1 (36 Rute `/api/v1/*` = 60 Metode HTTP + 5 Utilitas `/api/*`)**:
   - Seluruh error terstandarisasi pada **RFC 9457 (`application/problem+json`)** melalui `lib/api/problem.ts`.
   - Kontrak terdokumentasi otomatis melalui `GET /api/v1/openapi.json` (`lib/api/openapi/*`) yang sinkron dengan [docs/api/openapi.yaml](./api/openapi.yaml) dan pratinjau statis [docs/api/index.html](./api/index.html).
3. **PostgreSQL 17 + Prisma 7 ORM (`21` Model & `17` Enum)**:
   - Menegakkan `onDelete: Restrict` pada seluruh entitas klinis & master (kepatuhan retensi Permenkes No. 24/2022).
   - Memisahkan metadata pencarian operasional (`primary_icd10`, `created_at`, foreign keys) dari ciphertext klinis (`encrypted_payload`, `iv_hex`, `hmac_digest`) dan metadata tanda tangan (`signature_hex`, `signing_key_id`, `signed_at`). Detail skema lengkap ada di [docs/PAW/database.md](./PAW/database.md).

---

## 5. Topologi Deployment & Pipeline CI/CD (`v1.0`)

JagaMedis menggunakan dua konfigurasi deployment yang saling melengkapi:

| Lingkungan | Stack & Topologi | Tujuan Utama |
| :--- | :--- | :--- |
| **Publik HTTPS (`D1` — PAW F5)** | **Vercel Free** (Next.js 16 Edge/Serverless HTTPS TLS 1.3) + **Neon PostgreSQL 17 Free** (`sslmode=require`), origin otomatis via `BETTER_AUTH_URL` / `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` (`lib/auth.ts`). | Akses HTTPS publik dari jaringan mana pun untuk evaluasi 4 dimensi (Fungsionalitas, SUS, Lighthouse, Keamanan) & demonstrasi PAW. |
| **Hardened Container & VM (KKS)** | **Docker Compose 3 Container Non-Root** (`gateway` Nginx `UID 101` TLS 1.2/1.3 + HSTS `:8443`, `app` Node 24 Alpine `UID 1000` `npm ci`, `db` Postgres 17 `UID 70`, `cap_drop: ALL`, `no-new-privileges:true`, `mem_limit`/`cpus`/`pids_limit`, rotasi log JSON, `app`/`db` tanpa `ports:`) + **Lima Ubuntu 22.04 VM** (`SSH key-only`, UFW, Lynis `75/100`). | Bukti pengerasan host, segmentasi jaringan, TLS, Trivy `0` CVE, SBOM CycloneDX, & backup/restore RTO/RPO KKS. |

### Pipeline CI/CD (`.github/workflows/ci.yml`)
Setiap `push` ke `main` / `final-project/**` dan `pull_request` ke `main` menjalankan 4 job otomatis:
1. **`quality-and-unit`**: `npm ci`, `prisma generate`, ESLint, `tsc --noEmit`, `npm run test:kripto` (28/28 offline), & `npm run test:unit` (44/44).
2. **`integration-postgres`**: Service `postgres:17-alpine` (`produk_test`), `prisma migrate deploy`, & `npm run test:integrasi` (DAL + Anti-IDOR).
3. **`build-and-openapi`**: `@redocly/cli lint docs/api/openapi.yaml` & `npm run build` (`60/60` halaman).
4. **`security-scan`**: `gitleaks` (riwayat penuh dengan `.gitleaks.toml`) & `npm audit --omit=dev --audit-level=high`.
