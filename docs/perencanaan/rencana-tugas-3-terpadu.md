# Master Plan Eksekusi Terpadu Tugas 3 (PAW + Kriptografi + KKS) — JagaMedis

> **Metadata & Instruksi Baca untuk Agent Eksekutor**
> - **Proyek**: **JagaMedis** (sebelumnya *Resilio-Health*) — Cryptographic Offline-First HIS & RME
> - **Baseline Kode Aktual**: **`v0.3.7`** (branch `feature/changingAuthFramework`, commit `de1cdea` — Unified Better Auth `1.7.30`, Next.js `^16.4.5`, React `19.2.8`, Prisma `^7.10.1` / PostgreSQL `17.6`, **20 model & 16 enum**, **40 Route Handlers**, **18 berkas Vitest / 139 tes**)
> - **Tanggal Rencana**: 14 Desember 2026
> - **Target Rilis Terpadu**: Satu *commit* final bersih untuk **2 tag bersamaan** — **`v0.3`** (PAW + Kriptografi) dan **`sec-0.3`** (KKS) — diselesaikan sebelum tenggat paling awal (**Sabtu, 19 Desember 2026, 23.59 WIB**) agar nol selisih antar-tag dan tag tidak perlu dipindahkan setelah tenggat.
> - **Keputusan Arsitektur yang Sudah Disetujui Pengguna**:
>   1. **Modularisasi API (`Tahap 0`)**: Pecah seluruh handler `/api/v1/*` sehingga setiap metode HTTP (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`) berada pada **satu file terpisah** (`lib/api/handlers/<domain>/<aksi>.ts`) dengan `app/api/v1/**/route.ts` sebagai *entrypoint* tipis.
>   2. **Kriptografi Tugas 3 (`Opsi K1`)**: **Digital Signature `Ed25519` (RFC 8032 / NIST FIPS 186-5)** pada pengesahan RME & Surat Rujukan + **Registri & Siklus Hidup Kunci Medikolegal Dokter** (pembangkitan, penyimpanan terbungkus `AES-256-GCM`, sidik jari `SHA-256` registri e-KYD, rotasi, revokasi & penanganan kompromi `compromisedAt`, verifikasi *Fail-Closed*).
>   3. **KKS Tugas 3 (`Opsi S1`)**: **HTTPS TLS 1.2/1.3 + HSTS** pada Nginx `gateway`, **Structured JSON Audit Emitter** (waktu UTC tersinkron), **Engine & Skrip Deteksi 3+ Skenario Serangan di `security/detection/`**, skrip uji riil (`nmap`, `tls-check`, `gitleaks`, `pg_dump`/`pg_restore`), serta seluruh dokumen `security/` (playbooks, BCP RTO/RPO, tabletop, analisis risiko sebelum–sesudah).
> - **Dokumen Sumber Instruksi**:
>   - PAW: [docs/PAW/Tugas3/Instruksi.md](../PAW/Tugas3/Instruksi.md) (Tenggat 19 Des 2026, Tag `v0.3`)
>   - KKS: [docs/KKS/Tugas3/Instruksi.md](../KKS/Tugas3/Instruksi.md) (Tenggat 20 Des 2026, Tag `sec-0.3`)
>   - Kriptografi: [docs/cryptography/Tugas3/Instruksi.md](../cryptography/Tugas3/Instruksi.md) (Tenggat 22 Des 2026, Tag `v0.3`)

---

## 1. Aturan Wajib & Batasan Non-Negosiabel Saat Eksekusi

Agent yang mengeksekusi dokumen ini **WAJIB** mematuhi seluruh aturan berikut tanpa pengecualian:
1. **Jangan Mengulangi yang Sudah Selesai**: Pertahankan seluruh 40 Route Handlers yang sudah ada, Better Auth `1.7.30` (`lib/auth.ts`, `lib/dal.ts`, `lib/otorisasi.ts`, `lib/auth/better-auth-session.ts`), layanan cuaca Open-Meteo (`lib/eksternal/cuaca.ts`, `components/KartuCuaca.tsx`), kriptografi simetris `lib/crypto/{hex,hkdf,aes,hmac}.ts`, dan 6 berkas bukti `sec-0.2` di `security/` (`access-tests.md`, `lynis-*`, `image-scan-*`, `sbom.cdx.json`) agar `./scripts/verify-hardening.sh` tetap lulus **5/5 pilar**.
2. **Standar Teknis Next.js 16 / React 19 / Zod v4**:
   - `params`, `searchParams`, `cookies()`, dan `headers()` wajib `await`.
   - Zod v4 (`^4.6.7`): selalu pakai objek `{ message: "..." }` (dilarang `required_error` / `invalid_type_error` / `errorMap`).
   - React 19 Compiler: jangan memanggil `setState` sinkron langsung di dalam `useEffect` (bungkus loader async dalam `setTimeout(..., 0)` + `clearTimeout`), dan jangan memanggil `Date.now()` / `Math.random()` di body render.
   - Isolasi 3-lapisan: seluruh modul server (termasuk seluruh file baru di `lib/api/handlers/**`, `lib/audit/**`, `features/*/signing-service.ts`) wajib memakai `import "server-only";`.
   - Modularitas ISO/IEC 25010: setiap berkas di bawah `features/` wajib **$\le 350$ baris**.
3. **UI & Aksesibilitas**: Enterprise UI bersih, ikon SVG monokrom (`components/ui/Icons.tsx`), **nol emoji kasual** (baik di kode, dokumen, maupun laporan), nol `window.alert`/`window.confirm` (pakai `Modal`/`ConfirmModal`/`ToastBanner`), dan 100% `<label htmlFor>` tertaut ke `id`.
4. **Zero Secrets & Zero PII Nyata**: Tidak ada kunci privat mentah, sertifikat `.key`/`.pem` lokal, token, password produksi, atau data pribadi nyata di Git. Direktori `.certs/` dan `logs/` wajib ditambahkan ke `.gitignore` dan `.dockerignore`; tambahkan variabel baru (`SIGNING_KEY_WRAP_SECRET`) hanya sebagai placeholder aman di `.env.example`.
5. **Zero Hallucination pada Pengujian & Bukti Riil**:
   - Hanya laporkan keluaran perintah yang benar-benar dieksekusi (`npm run lint`, `npx tsc --noEmit`, `npx prisma validate && npx prisma generate`, tes unit/mocked offline Vitest, `./scripts/verify-hardening.sh`).
   - Bukti infrastruktur lokal yang tidak bisa dijalankan dari sandbox (`nmap`, `openssl`/`tls-check`, `gitleaks` riwayat penuh Git, waktu *restore* riil `pg_dump`/`pg_restore`, full DB Vitest, `npm run build`, `@redocly/cli lint`) **tidak boleh dikarang**. Sediakan skrip otomatis yang siap dijalankan pengguna + penanda `[Isi dari keluaran skrip lokal]` jika ada tabel waktu/hasil yang menunggu eksekusi lokal.
6. **Kebijakan Git & `AGENTS.md`**:
   - **DILARANG** menjalankan `git commit`, `git tag`, atau `git push` otomatis — berikan panduan perintah saja di akhir.
   - Pertahankan baris 1–9 `AGENTS.md` (`<!-- BEGIN:nextjs-agent-rules --> ... <!-- END:nextjs-agent-rules -->`) persis *byte-for-byte*.

---

## 2. Peta Status Saat Ini (Sudah Ada vs Harus Dikerjakan)

| Mata Kuliah | Sudah Ada di `v0.3.7` (Pertahankan) | Belum Ada / Wajib Dikerjakan |
| :--- | :--- | :--- |
| **PAW (`v0.3`)** *(~95%)* | 40 Route Handlers + RFC 9457 (`lib/api/problem.ts`), Open-Meteo (`lib/eksternal/cuaca.ts` + `KartuCuaca.tsx`), `docs/api/openapi.yaml`, Better Auth `1.7.30` + 4 peran RBAC + kepemilikan server (`lib/dal.ts`, `lib/otorisasi.ts`, `requireApiSession`), 18 berkas Vitest (139 tes). | 1. Buat **`docs/keamanan.md`** di root `docs/` (minimal 5 kategori **OWASP Top 10:2025**, matriks akses, laporan uji keamanan, keterbatasan & risiko residual).<br>2. Sinkronisasi `docs/api/openapi.yaml` & `lib/api/openapi-spec.ts` dengan endpoint baru kunci publik.<br>3. Pembaruan `README.md` & `AI_LOG.md`. |
| **Kriptografi (`v0.3`)** *(~15%)* | Primitif simetris (`lib/crypto/{hex,hkdf,aes,hmac}.ts`), `tests/crypto.test.ts` (11/11), struktur `KEPUTUSAN.md` & `AI_LOG.md`. | 1. **Bagian A (50 poin)**: Implementasi **`Ed25519` Digital Signature** (`lib/crypto/signature.ts`) terintegrasi di alur utama RME & Surat Rujukan + sidik jari SHA-256 registri e-KYD + tabel peran kunci & diagram + min. 5 uji (min. 2 negatif).<br>2. **Bagian B (50 poin)**: Model `DoctorSigningKey` & fitur siklus hidup kunci (**generate, AES-GCM wrap storage, rotate, revoke/compromise `compromisedAt`**) + API `/api/v1/keys/*` + UI + `docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md` + ADR perbandingan $\ge 2$ alternatif di `KEPUTUSAN.md` + min. 2 uji fitur (sebelum vs sesudah). |
| **KKS (`sec-0.3`)** *(~35%)* | Segmentasi `docker-compose.yml` (`app`/`db` `expose` internal), UFW & SSH key-only di `scripts/harden-os.sh`, `asset-inventory.md`, `risk-register.md`, `security_audit_logs` + `/admin/siem-monitor`, 7 SOP di `docs/sop/`. | 1. **Bagian A (50 poin)**: Aktifkan **HTTPS TLS 1.2/1.3 + HSTS** di `docker/nginx-unprivileged.conf` & `docker-compose.yml`, `scripts/generate-local-tls.sh`, `scripts/backup-restore-test.sh`, `security/{firewall-rules,data-classification,secrets,backup-restore}.md`, plus skrip pengumpul bukti riil `scan-{before,after}.txt`, `tls-check.txt`, `gitleaks.json`, dan analisis risiko sebelum–sesudah.<br>2. **Bagian B (50 poin)**: `lib/audit/siem-emitter.ts` (log JSON terpusat UTC), `security/detection/{rules.json,evaluate-logs.mjs,simulate-attacks.sh}` (min. 3 serangan TP + 1 FP), `security/alerts-analysis.md`, `security/playbooks/{PB-01,PB-02,PB-03}.md`, `security/bcp.md`, `security/tabletop-report.md`, & `docs/KKS/Tugas3/LaporanTugas3_KKS.md`. |

---

## 3. Tahap 0 — Modularisasi Handler API per Metode HTTP (`1 Aksi = 1 File`)

### Prinsip Desain
- Next.js 16 App Router mewajibkan satu berkas `route.ts` per URL path. Agar setiap metode (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`) terpisah di file sendiri yang fokus (`~40–150` baris) tanpa mengubah URL atau memecah satu pun dari 18 berkas tes Vitest:
  - Setiap `app/api/v1/**/route.ts` diubah menjadi **thin entrypoint** (2–10 baris) yang hanya melakukan `export { handleX as GET } from "@/lib/api/handlers/..."`.
  - Seluruh implementasi logika handler dipindahkan ke **`lib/api/handlers/<domain>/<aksi>.ts`** dengan `import "server-only";`.

### Pemetaan Lengkap 35 Route `/api/v1/*` Existing + 5 Route Baru Kriptografi

| Route File (`app/api/v1/.../route.ts`) | Metode | Target Berkas Handler (`lib/api/handlers/...`) |
| :--- | :--- | :--- |
| `auth/session/route.ts` | `GET`, `POST`, `DELETE` | `auth/session-get.ts`, `auth/session-create.ts`, `auth/session-delete.ts` |
| `faskes/route.ts` | `GET`, `POST` | `faskes/list.ts`, `faskes/create.ts` |
| `faskes/[id]/route.ts` | `GET`, `PATCH`, `DELETE` | `faskes/get.ts`, `faskes/update.ts`, `faskes/remove.ts` |
| `faskes/[id]/doctors/route.ts` | `GET` | `faskes/doctors.ts` |
| `faskes/[id]/quarantine/route.ts` | `PATCH` | `faskes/quarantine.ts` |
| `appointments/route.ts` | `GET`, `POST` | `appointments/list.ts`, `appointments/create.ts` |
| `appointments/[id]/route.ts` | `GET`, `PATCH`, `DELETE` | `appointments/get.ts`, `appointments/update.ts`, `appointments/remove.ts` |
| `appointments/[id]/check-in/route.ts` | `POST` | `appointments/check-in.ts` |
| `appointments/[id]/triage/route.ts` | `PUT` | `appointments/triage.ts` |
| `appointments/[id]/assign-dpjp/route.ts` | `POST` | `appointments/assign-dpjp.ts` |
| `medical-records/route.ts` | `GET`, `POST` | `medical-records/list.ts`, `medical-records/create.ts` |
| `medical-records/[id]/route.ts` | `GET`, `PUT`, `DELETE` | `medical-records/get.ts`, `medical-records/reject-put.ts`, `medical-records/reject-delete.ts` |
| `medical-records/[id]/addenda/route.ts` | `POST` | `medical-records/addenda-create.ts` |
| `medical-records/[id]/attachments/route.ts` | `GET`, `POST` | `medical-records/attachments-list.ts`, `medical-records/attachments-create.ts` |
| `attachments/[id]/route.ts` | `GET` | `medical-records/attachment-get.ts` |
| `patients/me/route.ts` | `GET`, `PATCH` | `patients/me-get.ts`, `patients/me-update.ts` |
| `patients/me/family-members/route.ts` | `GET`, `POST` | `patients/family-list.ts`, `patients/family-create.ts` |
| `patients/me/family-members/[id]/route.ts` | `PATCH`, `DELETE` | `patients/family-update.ts`, `patients/family-remove.ts` |
| `access-grants/route.ts` | `GET`, `POST` | `access-grants/list.ts`, `access-grants/create.ts` |
| `access-grants/[id]/revoke/route.ts` | `POST` | `access-grants/revoke.ts` |
| `break-glass/route.ts` | `POST` | `access-grants/break-glass.ts` |
| `referrals/route.ts` | `GET`, `POST` | `referrals/list.ts`, `referrals/create.ts` |
| `referrals/[id]/route.ts` | `GET`, `PATCH` | `referrals/get.ts`, `referrals/update.ts` |
| `verifications/kyc/route.ts` | `GET` | `verifications/kyc-list.ts` |
| `verifications/kyc/[id]/route.ts` | `PATCH` | `verifications/kyc-decide.ts` |
| `verifications/kyd/route.ts` | `GET` | `verifications/kyd-list.ts` |
| `verifications/kyd/[id]/route.ts` | `PATCH` | `verifications/kyd-decide.ts` |
| `trouble-tickets/route.ts` | `GET`, `POST` | `trouble-tickets/list.ts`, `trouble-tickets/create.ts` |
| `trouble-tickets/[id]/route.ts` | `GET`, `PATCH`, `DELETE` | `trouble-tickets/get.ts`, `trouble-tickets/update.ts`, `trouble-tickets/remove.ts` |
| `items/[id]/route.ts` | `GET`, `PATCH`, `DELETE` | `items/get.ts`, `items/update.ts`, `items/remove.ts` |
| `audit-logs/route.ts` | `GET` | `system/audit-logs.ts` |
| `sync/outbox/route.ts` | `POST` | `system/sync-outbox.ts` |
| `cuaca/route.ts` | `GET` | `system/cuaca.ts` |
| `pengguna/route.ts` | `GET` | `system/pengguna.ts` |
| `openapi.json/route.ts` | `GET` | `system/openapi.ts` |
| **BARU** `keys/registry/route.ts` | `GET` | `keys/registry.ts` |
| **BARU** `keys/generate/route.ts` | `POST` | `keys/generate.ts` |
| **BARU** `keys/rotate/route.ts` | `POST` | `keys/rotate.ts` |
| **BARU** `keys/[id]/revoke/route.ts` | `POST` | `keys/revoke.ts` |
| **BARU** `verify-signature/route.ts` | `POST` | `keys/verify-signature.ts` |

*(Catatan: 5 rute utilitas/kompatibilitas di `app/api/{health,auth/[...all],auth/session,attachments,sync/outbox}/route.ts` sudah tipis dan delegasi ke `lib/auth.ts` / `lib/api/services/*`; biarkan tetap kompak.)*

**Verifikasi Tahap 0**: Jalankan `npx tsc --noEmit`, `npm run lint`, dan seluruh tes API offline (`tests/v035-rest-api-v1.test.ts`, `tests/api-v1-phase-b.test.ts`, `tests/access-control.test.ts`, `tests/api/cuaca.test.ts`) sebelum lanjut ke Tahap 1.

---

## 4. Tahap 1 — Kriptografi Tugas 3: `Ed25519` Digital Signature & Siklus Hidup Kunci (Opsi K1)

### 4.1 Primitif Kriptografi Kunci Publik (`lib/crypto/signature.ts`)
- **Algoritma Standar (tanpa algoritma baru)**:
  - **Tanda Tangan Digital**: **`Ed25519`** (RFC 8032 / NIST FIPS 186-5) menggunakan `node:crypto` native (`generateKeyPairSync("ed25519")`, `sign(null, ...)`, `verify(null, ...)`).
  - **Sidik Jari Kunci Publik (A2 100%)**: `SHA-256` atas DER SPKI kunci publik diformat `SHA256:<hex-64>` (plus tampilan ringkas `XX:XX:...` untuk UI & registri e-KYD).
  - **Key Wrapping Kunci Privat**: Kunci privat PKCS8 DER dibungkus memakai **`HKDF-SHA256` + `AES-256-GCM`** (IV 96-bit CSPRNG, AAD `KEYWRAP:DOCTOR:{doctorId}|KEY:{keyId}|V:{version}`) dengan *Key Encryption Key* (KEK) dari `process.env.SIGNING_KEY_WRAP_SECRET` (fallback deterministik khusus `NODE_ENV === "test"` / dev sintetis yang **ditolak** jika kosong di `NODE_ENV === "production"`).
  - **Kanonisasi Payload Deterministik**:
    - RME: `canonicalizeMedicalRecordForSigning({ recordId, patientId, doctorId, faskesId, primaryIcd10, encryptedPayload, ivHex, hmacDigest, version, signedAt })` -> string JSON berurutan kunci tetap.
    - Rujukan: `canonicalizeReferralForSigning({ referralId, patientId, issuedByDoctorId, sourceFaskesId, targetFaskesId, targetSpecialty, urgency, diagnosisIcd10, clinicalSummary, signedAt })`.
  - **Fail-Closed**: `verifyEd25519Signature()` wajib memvalidasi format hex ketat tanda tangan (tepat **64 byte = 128 karakter hex** via `lib/crypto/hex.ts`), menolak PEM cacat, dan mengembalikan `false` tanpa membocorkan detail kesalahan internal.
- Ekspor di `lib/crypto/index.ts`.

### 4.2 Skema Database & Migrasi (`prisma/schema.prisma`)
- Tambah enum:
  ```prisma
  enum SigningKeyStatus {
    ACTIVE
    ROTATED
    REVOKED
    COMPROMISED
  }
  ```
- Tambah nilai pada enum `AuditAction` (jika diperlukan): `KEY_GENERATED`, `KEY_ROTATED`, `KEY_REVOKED`, `KEY_COMPROMISED`, `SIGNATURE_INVALID`.
- Tambah model **`DoctorSigningKey`** (`@@map("doctor_signing_keys")`):
  - `id` (`String @id @db.VarChar(36)`, mis. `KEY-DOC01-V1`)
  - `doctorId` (`String @map("doctor_id") @db.VarChar(32)`, relasi ke `Doctor` `onDelete: Restrict`)
  - `version` (`Int @default(1)`)
  - `algorithm` (`String @default("Ed25519") @db.VarChar(30)`)
  - `publicKeyPem` (`String @map("public_key_pem") @db.Text`)
  - `publicKeyFingerprint` (`String @unique @map("public_key_fingerprint") @db.Char(64)`)
  - `wrappedPrivateKeyHex` (`String @map("wrapped_private_key_hex") @db.Text`)
  - `wrapIvHex` (`String @map("wrap_iv_hex") @db.Char(24)`)
  - `status` (`SigningKeyStatus @default(ACTIVE)`)
  - `activatedAt` (`DateTime @default(now()) @map("activated_at") @db.Timestamptz`)
  - `rotatedAt` (`DateTime? @map("rotated_at") @db.Timestamptz`)
  - `revokedAt` (`DateTime? @map("revoked_at") @db.Timestamptz`)
  - `compromisedAt` (`DateTime? @map("compromised_at") @db.Timestamptz`)
  - `revocationReason` (`String? @map("revocation_reason") @db.Text`)
  - `@@unique([doctorId, version])`
  - `@@index([doctorId, status])`
- Tambah 4 kolom opsional (kompatibel mundur) pada **`MedicalRecord`** & **`Referral`**:
  - `signatureHex` (`String? @map("signature_hex") @db.Char(128)`)
  - `signingKeyId` (`String? @map("signing_key_id") @db.VarChar(36)`)
  - `signedAt` (`DateTime? @map("signed_at") @db.Timestamptz`)
  - `signatureAlgorithm` (`String? @map("signature_algorithm") @db.VarChar(30)`)
- Buat migrasi SQL baru `prisma/migrations/<timestamp>_add_doctor_signing_keys/migration.sql` dan jalankan `npx prisma validate && npx prisma generate`.
- Perbarui **`prisma/seed.ts`**: bangkitkan pasangan kunci `Ed25519` sintetis aktif untuk dokter seed (`DOC-01`, `DOC-02`, dst.) dan tandatangani RME serta Rujukan seed secara riil.
- Perbarui `resetProdukTestFaskes()` di `tests/api/faskes.test.ts` & `tests/api/faskes-id.test.ts` agar menghapus `doctorSigningKey` sebelum `doctor`/`faskes` (menghindari pelanggaran `onDelete: Restrict`).

### 4.3 Layanan Penandatanganan & Siklus Hidup Kunci (`features/keys/` & `features/medical-records/`)
*(Semua file wajib `<= 350` baris dan `import "server-only"` kecuali komponen klien UI)*
1. **`features/keys/signing-service.ts`**:
   - `ensureActiveDoctorSigningKey(doctorId)`: ambil kunci `ACTIVE` dokter (atau tolak/bangkitkan terkelola).
   - `signMedicalRecordDocument(input)`: unwrap kunci privat dokter via KEK, buat `Ed25519` signature atas payload kanonis RME, kembalikan `{ signatureHex, signingKeyId, signedAt, signatureAlgorithm: "Ed25519" }`.
   - `signReferralDocument(input)`: sama untuk surat rujukan lintas faskes.
   - `verifySignedDocument(input)` (**Kebijakan Verifikasi *Fail-Closed* Penuh — B3 100%**):
     - Cek keberadaan kunci `signingKeyId` di `doctor_signing_keys` + verifikasi kecocokan `publicKeyFingerprint`.
     - Cek siklus hidup kunci terhadap `signedAt`:
       - `ACTIVE`: lanjut verifikasi matematis `Ed25519`.
       - `ROTATED`: valid **hanya jika** `signedAt <= rotatedAt` (dokumen historis sebelum rotasi tetap sah per Permenkes 24/2022); jika `signedAt > rotatedAt` -> **TOLAK (`KEY_ROTATED_AFTER_USE`)**.
       - `REVOKED`: tolak jika `signedAt >= revokedAt` (`KEY_REVOKED`).
       - `COMPROMISED`: tolak jika `signedAt >= compromisedAt` (`KEY_COMPROMISED`) + catat SIEM `CRITICAL` (`SIGNATURE_INVALID`).
     - Jalankan `verifyEd25519Signature()` atas payload kanonis. Jika gagal -> **TOLAK (`SIGNATURE_MISMATCH`)** + catat SIEM `CRITICAL`.
2. **Integrasi ke Alur Utama (A1 100%)**:
   - Panggil `signMedicalRecordDocument` saat pembuatan RME (`features/medical-records/exam-actions.ts`, `lib/api/handlers/medical-records/create.ts`) dan addendum (`features/medical-records/addendum-actions.ts`, `lib/api/handlers/medical-records/addenda-create.ts`).
   - Panggil `signReferralDocument` saat penerbitan rujukan (`features/referrals/referral-actions.ts`, `lib/api/handlers/referrals/create.ts`).
3. **Fitur Siklus Hidup Kunci (`features/keys/key-lifecycle-service.ts` & `features/keys/key-lifecycle-actions.ts` + `lib/actions/keys.ts`)**:
   - `generateDoctorSigningKey(doctorId, actor)`: pembangkitan pasangan kunci `Ed25519` baru + audit `KEY_GENERATED`.
   - `rotateDoctorSigningKey(doctorId, actor)`: transaksi atomik menandai kunci `ACTIVE` lama -> `ROTATED` (`rotatedAt = now`) dan menerbitkan versi `v+1` berstatus `ACTIVE` + audit `KEY_ROTATED`.
   - `revokeOrCompromiseSigningKey({ keyId, mode: "REVOKED" | "COMPROMISED", compromisedAt, reason, autoReplace }, actor)`: transaksi atomik mencabut kunci dengan stempel `revokedAt` / `compromisedAt`, opsional menerbitkan kunci pengganti `v+1`, dan memicu audit SIEM `CRITICAL` (`KEY_COMPROMISED` / `KEY_REVOKED`).
   - Ekspos melalui 5 endpoint API v1 baru (memakai pola Tahap 0):
     - `GET /api/v1/keys/registry` (publik/terautentikasi — daftar kunci publik + sidik jari SHA-256 + status, **nol kunci privat**).
     - `POST /api/v1/keys/generate` (`nakes` untuk diri sendiri / `admin`).
     - `POST /api/v1/keys/rotate` (`nakes` untuk diri sendiri / `admin`).
     - `POST /api/v1/keys/[id]/revoke` (`nakes` pemilik kunci / `admin`, mendukung `REVOKED` & `COMPROMISED` + `compromisedAt` + `reason`).
     - `POST /api/v1/verify-signature` (terautentikasi — memverifikasi tanda tangan `medical_record` atau `referral` secara langsung).
4. **Integrasi UI (Monokrom Enterprise, Aksesibel)**:
   - Tambahkan komponen **`components/clinical/SignatureVerificationBadge.tsx`** (menampilkan status verifikasi `Ed25519`, `signingKeyId`, sidik jari SHA-256 ringkas, dan tombol "Verifikasi Ulang Tanda Tangan") pada detail RME (`MedicalRecordItemCard.tsx` / `PatientDetailWorkspace.tsx`) dan daftar/detail Rujukan (`staf/rujukan/page.tsx` & `nakes/rujukan/page.tsx`).
   - Tambahkan halaman/panel manajemen siklus hidup kunci dokter (**`app/(dashboard)/nakes/kunci-digital/page.tsx`** + menu di `RoleNav.tsx` untuk `nakes` & ringkasan registri di konsol `admin`) untuk melihat sidik jari kunci publik, melakukan **Rotasi Kunci**, dan **Laporkan Kompromi / Cabut Kunci** menggunakan `<ConfirmModal>` WCAG.

### 4.4 Suite Uji Otomatis (`tests/public-key-crypto.test.ts` — 100% A3 & B4)
Tulis **minimal 8 skenario uji Vitest offline/mocked** (dapat dijalankan ulang kapan saja tanpa bergantung waktu):
1. **A3-01 (Positif)**: Pembangkitan pasangan kunci `Ed25519` + sidik jari `SHA-256` deterministik + tanda tangan & verifikasi RME kanonis lulus (`valid: true`).
2. **A3-02 (Positif)**: Tanda tangan & verifikasi Surat Rujukan digital lintas faskes lulus (`valid: true`).
3. **A3-03 (Positif + Negatif KEK)**: Pembungkusan kunci privat (`AES-256-GCM` + `HKDF`) berhasil dibuka dengan KEK sah dan ditolak *Fail-Closed* dengan KEK salah.
4. **A3-04 (Negatif 1 — Tamper Payload)**: Modifikasi 1 karakter diagnosis/ciphertext setelah ditandatangani -> ditolak (`valid: false`).
5. **A3-05 (Negatif 2 — Kunci Publik Salah)**: Verifikasi dokumen dokter `DOC-01` memakai kunci publik dokter `DOC-02` -> ditolak (`valid: false`).
6. **A3-06 (Negatif 3 — Signature Korup)**: Tanda tangan hex cacat / panjang != 128 hex -> ditolak *Fail-Closed*.
7. **B4-01 (Siklus Hidup — Rotasi Kunci)**: Dokter melakukan rotasi `v1 (ROTATED)` -> `v2 (ACTIVE)`. Dokumen lama sebelum `rotatedAt` tetap valid, dokumen baru memakai `v2`, dan percobaan penandatanganan pasca-rotasi memakai `v1` ditolak.
8. **B4-02 (Siklus Hidup — Penanganan Kompromi & Manfaat Sebelum vs Sesudah)**: Membuktikan perbandingan **sebelum fitur** (tanpa revokasi, kunci bocor masih memvalidasi dokumen palsu) vs **sesudah fitur** (setelah status `COMPROMISED` + `compromisedAt`, dokumen bertanda tangan pasca-kompromi langsung ditolak *Fail-Closed* + kunci pengganti aktif).

### 4.5 Dokumen Wajib Kriptografi Tugas 3
- **`docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`**:
  - Bagian A: Tabel peran kunci lengkap (pembuat, pemegang, tujuan, tempat simpan, mekanisme autentikasi kunci publik via sidik jari SHA-256 + registri e-KYD), diagram alur data Mermaid, pemetaan 5+ skenario uji.
  - Bagian B: Rumusan masalah, pengguna (Pasien, Dokter DPJP, Faskes Tujuan, Admin), model ancaman, cara kerja fitur siklus hidup kunci, **asumsi dan batas keamanan eksplisit** (100% kriteria **B1**).
- **`KEPUTUSAN.md`**: Tambahkan **ADR-24** (Pemilihan Tanda Tangan Digital `Ed25519` + Registri Sidik Jari e-KYD) dan **ADR-25** (Strategi Siklus Hidup Kunci & Pembungkusan Kunci Privat `AES-256-GCM` KEK) yang membandingkan **minimal 3 alternatif** (`Ed25519` vs `ECDSA P-256` vs `RSA-PSS 2048` / `X25519` hibrida) dengan kriteria eksplisit (ukuran kunci/signature, resistensi kesalahan nonce, performa, dukungan native Node/Web Crypto, dampak ke enkripsi simetris existing), **konsekuensi**, **pemicu peninjauan ulang**, dan **bukti uji/ukuran aktual** (100% kriteria **B2**).

---

## 5. Tahap 2 — PAW Tugas 3: Finalisasi `docs/keamanan.md` & Sinkronisasi (`v0.3`)

1. **Buat `docs/keamanan.md` (Wajib di root `docs/` — Kriteria B2 & B4 = 20 poin)**:
   - **Bagian 1 — Arsitektur Autentikasi & Otorisasi**: Ringkasan **Better Auth `1.7.30`** (`lib/auth.ts`, `lib/dal.ts`, `lib/otorisasi.ts`, `proxy.ts`, `requireSession`, `requireApiSession`) + alasan pemilihan Better Auth 1.x dibanding Auth.js v5.
   - **Bagian 2 — Matriks Akses 4 Peran & Kontrol Kepemilikan Objek**: Tabel `resource:aksi` (`Tamu`, `pasien`, `staf`, `nakes`, `admin`) + tabel kepemilikan (`user_id`, `patient_id`, `reporter_id`, `pemilik_id`, `doctor_id`) dan siapa yang boleh *bypass* (dengan syarat `AccessGrant` / PIN 6-digit / `Break-Glass`).
   - **Bagian 3 — Identifikasi & Mitigasi Risiko OWASP Top 10:2025 (Minimal 5 Kategori -> Sajikan 7 Kategori)**:
     - `A01:2025` *Broken Access Control*
     - `A02:2025` *Security Misconfiguration*
     - `A04:2025` *Cryptographic Failures*
     - `A05:2025` *Injection*
     - `A07:2025` *Authentication Failures*
     - `A08:2025` *Software or Data Integrity Failures* (termasuk integrasi `Ed25519`!)
     - `A09:2025` *Security Logging and Alerting Failures* (termasuk emitter JSON UTC & deteksi!)
     *(Setiap kategori mencantumkan: ancaman pada JagaMedis, kontrol mitigasi, alasan pemilihan, dan bukti berkas implementasi aktual).*
   - **Bagian 4 — Laporan Pengujian Keamanan & API Otomatis (Vitest)**: Tabel lengkap berisi kolom **Skenario**, **Hasil yang Diharapkan**, **Hasil Aktual**, dan **Status** (mencakup uji tanpa sesi `401`, salah peran `403`, beda pemilik `403`/`404`, validasi RFC 9457, layanan eksternal Open-Meteo, & tanda tangan `Ed25519`).
   - **Bagian 5 — Keterbatasan Implementasi & Risiko Residual (Menuju Final Project)**: Merujuk jujur pada [docs/perencanaan/rencana-hardening-keamanan-dan-siem.md](./rencana-hardening-keamanan-dan-siem.md) (mis. Key Wrapping passphrase `Argon2id` untuk `patients.encryption_key_hex`, CSP Nonce, MFA TOTP untuk `nakes`/`staf`/`admin`, rate limiter Redis, hash-chain DB).
2. **Sinkronisasi OpenAPI & Dokumentasi Proyek**:
   - Perbarui `docs/api/openapi.yaml` dan `lib/api/openapi-spec.ts` dengan 5 endpoint baru (`/keys/registry`, `/keys/generate`, `/keys/rotate`, `/keys/{id}/revoke`, `/verify-signature`) — pastikan nol `$ref` rusak dan nol komponen tak terpakai (`MISSING_REFS: []`, `UNUSED_COMPONENTS: []`).
   - Perbarui `README.md`, `CHANGELOG.md`, `EVALUASI.md`, `AI_LOG.md`, `AGENTS.md` (jaga baris 1–9 utuh!), `docs/PAW/rest_api_v1.md`, `docs/PAW/arsitektur.md`, `docs/database.md`, dan `docs/cryptography/CRYPTO_SPEC.md`.

---

## 6. Tahap 3 — KKS Tugas 3: Jaringan/TLS, Secrets, Backup/Restore, Logging/Deteksi & Tabletop (Opsi S1 — `sec-0.3`)

### 6.1 Bagian A — Kontrol Jaringan, TLS 1.2/1.3, Secrets, Data, & Backup (50 Poin)
1. **TLS 1.2/1.3 + HSTS pada Gateway & Segmentasi Compose (CP 1)**:
   - Perbarui **`docker/nginx-unprivileged.conf`**:
     - Server HTTP port `8080`: redirect `301` ke HTTPS `https://$host:8443$request_uri` (atau sediakan endpoint `/api/health` lokal bila diperlukan).
     - Server HTTPS port `8443 ssl`:
       - `http2 on;`
       - `ssl_certificate /etc/nginx/certs/jagamedis.crt;`
       - `ssl_certificate_key /etc/nginx/certs/jagamedis.key;`
       - `ssl_protocols TLSv1.2 TLSv1.3;` (menolak SSLv3, TLS 1.0, TLS 1.1).
       - `ssl_ciphers HIGH:!aNULL:!MD5:!RC4:!3DES;` & `ssl_prefer_server_ciphers on;`
       - `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`
       - `client_max_body_size 10m;` & `server_tokens off;`
       - Structured JSON access/error log (`log_format jagamedis_json escape=json ...`) ber-timestamp `$time_iso8601` (UTC) ke `/var/log/nginx/access.jsonl` / `stdout` untuk deteksi Bagian B!
   - Perbarui **`docker-compose.yml`**:
     - Mount `./.certs:/etc/nginx/certs:ro` pada service `gateway`, publish `"127.0.0.1:8080:8080"` dan `"127.0.0.1:8443:8443"`.
     - Pastikan `app` (`expose: 3000`) dan `db` (`expose: 5432`) **tetap murni internal** (`internal` network segmentasi atau bridge tanpa `ports:`), `cap_drop: ALL`, `no-new-privileges:true`, seluruhnya non-root.
     - Tambahkan volume/mount log bersama `./logs:/var/log/jagamedis` bila perlu untuk agregasi lokal.
   - Buat **`scripts/generate-local-tls.sh`**: membangkitkan sertifikat self-signed RSA/ECDSA lokal (`SAN: DNS:localhost,IP:127.0.0.1`) ke `.certs/` (tambahkan `.certs/` dan `logs/` ke `.gitignore` dan `.dockerignore` agar 0 private key masuk Git).
   - Buat **`security/firewall-rules.md`**: mendokumentasikan aturan UFW VM (`default deny incoming`, hanya SSH key-only + port gateway), topologi segmentasi jaringan Compose, serta ringkasan pemindaian port sebelum–sesudah (menunjuk `security/scan-before.txt` & `security/scan-after.txt`).
2. **Klasifikasi Data, Secrets, & Backup/Restore (CP 2)**:
   - Buat **`security/data-classification.md`**: 4 tingkat klasifikasi (`Sangat Rahasia`, `Rahasia`, `Internal`, `Publik`) untuk seluruh 21 model Prisma + berkas lokal, lengkap dengan kontrol at-rest, in-transit, & in-use.
   - Buat **`security/secrets.md`**: inventaris seluruh secret (`DATABASE_URL`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `SIGNING_KEY_WRAP_SECRET`), lokasi penyimpanan (`.env` di luar Git), prosedur rotasi langkah-demi-langkah, dan rujukan hasil pemindaian `security/gitleaks.json`.
   - Buat **`scripts/backup-restore-test.sh`**:
     - Mengambil `pg_dump --format=custom --compress=9` dari database JagaMedis (otomatis deteksi PostgreSQL lokal atau container `db`).
     - Mencatat ukuran berkas, checksum SHA-256 backup, membuat database uji sementara `jagamedis_restore_verify`, menjalankan `pg_restore`, memverifikasi jumlah baris tabel kunci (`users`, `faskes`, `patients`, `medical_records`, `doctor_signing_keys`), mencatat **durasi pemulihan riil dalam detik**, lalu membersihkan DB uji sementara.
   - Buat **`security/backup-restore.md`**: jadwal backup harian/mingguan, lokasi salinan (prinsip 3-2-1), prosedur pemulihan, dan tabel hasil uji restore (siap diisi output riil dari `scripts/backup-restore-test.sh`).

### 6.2 Bagian B — Security Logging Terpusat, 3+ Aturan Deteksi, Playbooks, BCP & Tabletop (50 Poin — Opsi S1)
1. **Structured JSON Security Log Emitter (`lib/audit/siem-emitter.ts`)**:
   - Dipanggil dari `recordSecurityAuditBestEffort` di `features/auth/guard.ts` (dan dari autentikasi gagal / rate limit di `lib/api/services/session-service.ts`).
   - Memancarkan 1 baris JSON valid dengan waktu **UTC tersinkron** (`new Date().toISOString()`), *log redaction* otomatis (tidak pernah mencetak password, cookie token, atau kunci privat), ke `stdout` (prefiks/channel `"JAGAMEDIS_SIEM"`) dan opsional append best-effort ke `process.env.SIEM_LOG_PATH || "logs/jagamedis-security.jsonl"`.
2. **Engine Deteksi & Skrip Simulasi di `security/detection/` (CP 3)**:
   - **`security/detection/rules.json`**: 4 aturan deteksi deterministik:
     1. **`DET-01` (Brute-Force Login)**: `>= 5` event `LOGIN_FAILED` / `RATE_LIMIT_TRIGGERED` (`401`/`429`) dari `ipAddress` atau `actorName` dalam 60 detik (`severity: HIGH`).
     2. **`DET-02` (BOLA/IDOR & Privilege Escalation Probe)**: `>= 2` event `IDOR_BLOCKED` (`403`) oleh aktor yang sama dalam 300 detik (`severity: CRITICAL`).
     3. **`DET-03` (Tamper Integritas / Kompromi Kunci)**: `>= 1` event `HMAC_MISMATCH`, `SIGNATURE_INVALID`, atau `KEY_COMPROMISED` (`severity: CRITICAL`).
     4. **`DET-04` (Akses Darurat Break-Glass / Ransomware Kill-Switch)**: `>= 1` event `BREAK_GLASS_ACCESS` atau `QUARANTINE_FASKES` (`severity: CRITICAL`).
   - **`security/detection/evaluate-logs.mjs`**: Script Node.js mandiri (nol dependensi tambahan) yang membaca log terpusat (aplikasi JSONL + log Nginx JSON + log sistem/simulasi), memverifikasi sinkronisasi timestamp UTC, mengevaluasi `rules.json`, menampilkan ringkasan alert, serta memisahkan *True Positive* vs *False Positive* pasca penyetelan ambang batas (*tuning*).
   - **`security/detection/simulate-attacks.sh`**: Skrip demo 1-klik yang dapat dijalankan ulang kapan saja saat demonstrasi KKS — memicu **3+ skenario serangan nyata** terhadap server lokal (`1. Brute-Force Login 401/429`, `2. BOLA/BFLA 403 IDOR_BLOCKED`, `3. Tamper Integritas / Verifikasi Tanda Tangan Gagal / Break-Glass`) **plus 1 skenario *False Positive*** (salah ketik sandi wajar 2x oleh pengguna sah yang sempat terpicu sebelum ambang disetel dari `>=2` menjadi `>=5`), lalu langsung memanggil `evaluate-logs.mjs`.
   - **`security/alerts-analysis.md`**: Analisis terstruktur setiap peringatan yang muncul, klasifikasi *True Positive* vs *False Positive* berbasis bukti baris log, dan dokumentasi penyetelan (*rule tuning*) ambang `DET-01` & pengecualian (*allowlist*) healthcheck internal.
3. **Playbooks, BCP, Tabletop Report, & Laporan Tugas 3 KKS (CP 4 + Analisis Risiko 20 Poin)**:
   - **`security/playbooks/PB-01-ransomware-kill-switch.md`**: Insiden ransomware di faskes (`QUARANTINE_FASKES` + mode Offline PWA + pemulihan backup DB).
   - **`security/playbooks/PB-02-bola-idor-and-brute-force.md`**: Serangan enumerasi/BOLA & *brute-force* kredensial (`429` + revokasi sesi Better Auth + blokir IP).
   - **`security/playbooks/PB-03-hmac-tamper-and-key-compromise.md`**: Deteksi `HMAC_MISMATCH` / `KEY_COMPROMISED` (isolasi RME terdampak, revokasi kunci `Ed25519` dengan `compromisedAt`, rotasi kunci pengganti, notifikasi UU PDP Pasal 46 3x24 jam).
   - *(Setiap playbook wajib memuat: **Peran & Tanggung Jawab**, **Decision Points**, **Langkah Penahanan (Containment)**, **Langkah Pemulihan (Recovery)**, dan **Target RTO/RPO**).*
   - **`security/bcp.md`**: *Business Continuity Plan* dengan target **RTO** & **RPO** rasional per tier layanan JagaMedis (IGD/Offline PWA: RTO 0 menit lokal / RPO 0 lokal; Server Pusat & PostgreSQL: RTO $\le 30$ menit, RPO $\le 15$ menit–24 jam sesuai jadwal backup).
   - **`security/tabletop-report.md`**: Laporan simulasi gladi insiden end-to-end (skenario gabungan *Brute-Force + BOLA + Kompromi Kunci / Ransomware Kill-Switch* dari deteksi hingga pemulihan), kronologi bertanda waktu, keputusan pada tiap *decision point*, evaluasi ketercapaian RTO/RPO, dan daftar perbaikan konkret.
   - **`docs/KKS/Tugas3/LaporanTugas3_KKS.md`**: Laporan komprehensif mencakup **Analisis Perbandingan Risiko Prioritas Sebelum–Sesudah (`RSK-01`..`RSK-05` — 20 poin)** (risiko turun, risiko tersisa, dan alasannya) + peta berkas Bagian A & B + panduan demonstrasi.
4. **Skrip Pengumpul Bukti Riil Lokal (`scripts/collect-kks-tugas3-evidence.sh`)**:
   - Menjalankan secara terurut di mesin pengguna: generate sertifikat `.certs/`, cek `nmap` (`security/scan-before.txt` / `scan-after.txt`), cek TLS (`openssl s_client` + `curl -kI` -> `security/tls-check.txt`), scan riwayat penuh Git via `gitleaks` (`security/gitleaks.json`), jalankan `scripts/backup-restore-test.sh`, jalankan `security/detection/simulate-attacks.sh`, dan jalankan `./scripts/verify-hardening.sh`.

---

## 7. Tahap 4 — Verifikasi Akhir & Panduan Tagging Bersama (`v0.3` + `sec-0.3`)

### 7.1 Verifikasi Wajib oleh Agent Sebelum Selesai (Di Sandbox)
1. `npx prisma validate && npx prisma generate` -> PASS.
2. `npm run lint` -> `0` error, `0` warning.
3. `npx tsc --noEmit` -> `0` error.
4. Seluruh suite uji offline/mocked Vitest (termasuk `tests/public-key-crypto.test.ts` baru, `tests/crypto.test.ts`, `tests/validations.test.ts`, `tests/phase4-ui-a11y-devops.test.ts`, `tests/v035-rest-api-v1.test.ts`, `tests/api-v1-phase-b.test.ts`, `tests/access-control.test.ts`, `tests/api/cuaca.test.ts`, `tests/eksternal/cuaca.test.ts`) -> 100% PASS.
5. `node security/detection/evaluate-logs.mjs --self-test` (atau evaluasi fixture simulasi) -> PASS.
6. `./scripts/verify-hardening.sh` -> 5/5 pilar PASS.
7. Audit ukuran `features/` -> 100% berkas $\le 350$ LOC.
8. Pastikan baris 1–9 `AGENTS.md` tidak berubah.

### 7.2 Verifikasi Riil & Tagging Bersama oleh Pengguna di Lokal
Setelah agent selesai, pengguna menjalankan di terminal lokal:
```bash
# 1. Migrasi DB baru (DoctorSigningKey + kolom signature) & seed
npx prisma migrate deploy && npx prisma generate && npx prisma db seed
npm run db:test

# 2. Pengujian penuh aplikasi & OpenAPI
npm run lint && npx tsc --noEmit
npx vitest run
npx @redocly/cli lint docs/api/openapi.yaml
npm run build

# 3. Pengumpulan bukti riil KKS Tugas 3 (TLS, nmap, gitleaks, backup/restore, 3 skenario deteksi)
./scripts/collect-kks-tugas3-evidence.sh

# 4. Pastikan zero secrets terlacak Git, lalu 1 commit final + 2 tag bersamaan
git status
git check-ignore -v .env .env.local .env.test .certs logs
git add -A
git commit -m "feat: complete Tugas 3 PAW, Cryptography Ed25519 key lifecycle, KKS TLS/detection/IR, and modular per-method API handlers"
git push origin HEAD

# Buat tag v0.3 (PAW & Kriptografi) dan sec-0.3 (KKS) pada commit final yang sama:
git tag -a v0.3 -m "Milestone 3 (v0.3) — PAW API/Auth/OWASP 2025 & Cryptography Ed25519 + Key Lifecycle"
git tag -a sec-0.3 -m "Tugas 3 KKS (sec-0.3) — Network/TLS 1.3, Secrets/Backup-Restore, Detection & Incident Response"
git push origin v0.3 sec-0.3
```

---

## 8. Checklist Kriteria Penilaian 100/100 Lintas 3 Mata Kuliah

- **PAW (`v0.3`)**: [ ] Min. 5 endpoint + RFC 9457 (`40` rute) · [ ] Layanan eksternal Open-Meteo + loading/error · [ ] `docs/api/openapi.yaml` valid Redocly · [ ] Vitest min. 5 endpoint lulus semua · [ ] Better Auth + 4 peran + kepemilikan server · [ ] **`docs/keamanan.md`** ($\ge 5$ OWASP Top 10:2025 + bukti + risiko residual) · [ ] `README.md` & `AI_LOG.md`.
- **Kriptografi (`v0.3`)**: [ ] **A1**: `Ed25519` terintegrasi alur utama RME & Rujukan (*Fail-Closed*) · [ ] **A2**: Tabel peran kunci + sidik jari SHA-256 registri e-KYD + diagram alur · [ ] **A3**: $\ge 5$ uji lulus termasuk $\ge 2$ uji negatif · [ ] **B1**: Rancangan fitur + asumsi & batas keamanan · [ ] **B2**: `KEPUTUSAN.md` $\ge 2$ alternatif + kriteria + konsekuensi + pemicu tinjau ulang + bukti ukuran · [ ] **B3**: Siklus hidup kunci (generate, wrap store, rotate, revoke & **penanganan kompromi kunci**) · [ ] **B4**: $\ge 2$ uji fitur + uji negatif + bukti manfaat sebelum–sesudah.
- **KKS (`sec-0.3`)**: [ ] `security/firewall-rules.md` + `scan-{before,after}.txt` (`nmap` port `3000`/`5432` tertutup) · [ ] Compose internal + `security/tls-check.txt` (TLS 1.2/1.3 + HSTS) · [ ] `security/data-classification.md` · [ ] `security/secrets.md` + `security/gitleaks.json` bersih · [ ] `security/backup-restore.md` (uji restore + waktu tercatat) · [ ] Analisis risiko prioritas sebelum–sesudah (`RSK-01`..`RSK-05`) · [ ] Log terpusat UTC + `security/detection/` ($\ge 3$ skenario demo ulang) · [ ] `security/alerts-analysis.md` (TP vs FP + tuning) · [ ] `security/playbooks/` + `security/bcp.md` (RTO/RPO) + `security/tabletop-report.md`.
