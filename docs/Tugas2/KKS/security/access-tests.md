# Matriks Kontrol Akses per Peran, Uji Akses Seimbang & Bukti Slow Hashing (Bcrypt)
## Kepatuhan Sub-CPMK 3 KKS — Penanda `sec-0.2`

- **Produk**: **JagaMedis** (`v0.3.5`, sebelumnya Resilio-Health) — Cryptographic Offline-First HIS & RME
- **Rujukan ID Risiko Tugas 1 (`docs/KKS/Security/risk-register.md`)**:
  - **`RSK-01`** (*Eksfiltrasi RME & Citra Medis via BOLA/IDOR & BFLA pada Server Actions & 21 Route Handlers*)
  - **`RSK-04`** (*Kompromi Kredensial Login, Pembajakan Sesi, & Eskalasi Hak Akses Host/Container*)
  - **`RSK-06`** (*Spoofing Akun Pasien e-KYC & Dokter Gadungan e-KYD*)
  - **`RSK-08`** (*Penyalahgunaan Protokol Darurat Break-Glass IGD*)
- **Mekanisme Penegakan**: Next.js 16 Network Boundary (`proxy.ts`) + Server Auth Guard (`requireSession()` & `requireApiSession()`) + Zero-Trust BOLA Gate (`access_grants` & PIN 6-Digit) + *Slow Adaptive Hashing* `bcryptjs` (Salt Rounds = 10)

---

## 1. Matriks Kontrol Akses per Peran (*Access Control Matrix — v0.3.5*)

| Wilayah Fitur / Endpoint API Aktual | Tanpa Sesi | Pasien (`pasien`) | Staf Nakes (`staf`) | Dokter DPJP (`nakes`) | Admin Regulator (`admin`) | Rujukan Risiko Tugas 1 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Navigasi Dasbor (`/pasien/*`, `/staf/*`, `/nakes/*`, `/admin/*`) via `proxy.ts`** | DENY (`307 /login`) | Hanya `/pasien/*` | Hanya `/staf/*` | Hanya `/nakes/*` | Hanya `/admin/*` | `RSK-01`, `RSK-04` |
| **Daftar Tanggungan Keluarga (`GET/POST /api/v1/patients/me/family-members`)** | DENY (`401`) | **ALLOW (Milik Sendiri)** | DENY (`403`) | DENY (`403`) | DENY (`403`) | `RSK-01` |
| **Pencabutan Izin Consent (`POST /api/v1/access-grants/[id]/revoke`)** | DENY (`401`) | **ALLOW (Milik Sendiri)** / DENY (`403` BOLA) | DENY (`403`) | DENY (`403`) | **ALLOW (Audit)** | `RSK-01`, `RSK-09` |
| **Admisi Check-In & Triase (`POST /api/v1/appointments/[id]/check-in`, `triage`)** | DENY (`401`) | DENY (`403`) | **ALLOW** | DENY (`403`) | **ALLOW** | `RSK-01` |
| **Penugasan DPJP Ber-PIN (`POST /api/v1/appointments/[id]/assign-dpjp`)** | DENY (`401`) | DENY (`403`) | **ALLOW (PIN Cocok)** / DENY (`403` PIN Salah) | DENY (`403`) | **ALLOW (PIN Cocok)** | `RSK-01` |
| **Baca Detail RME (`GET /api/v1/medical-records/[id]`)** | DENY (`401`) | **ALLOW (Milik Sendiri)** / DENY (`403` BOLA) | DENY (`403`) | **ALLOW (DPJP / Grant Aktif)** / DENY (`403` BOLA) | **Metadata Saja** (`encryptedPayload: null`) | `RSK-01`, `RSK-02` |
| **Tulis RME SOAP & Addendum (`POST /api/v1/medical-records`, `addenda`)** | DENY (`401`) | DENY (`403`) | DENY (`403`) | **ALLOW (Consent/Encounter Aktif)** | DENY (`403`) | `RSK-01`, `RSK-03`, `RSK-09` |
| **Unduh Citra Diagnostik (`GET /api/attachments?id=...`)** | DENY (`401`) | **ALLOW (Milik Sendiri)** / DENY (`403` BOLA) | **ALLOW (Terbatas)** | **ALLOW (Terotorisasi)** | **ALLOW (Metadata)** | `RSK-01`, `RSK-02` |
| **Sinkronisasi Outbox Offline (`POST /api/sync/outbox`)** | DENY (`401`) | DENY (`403`) | **ALLOW** | **ALLOW (HMAC Valid & Faskes Aktif)** | **ALLOW** | `RSK-03`, `RSK-05` |
| **Master Faskes & Kill-Switch (`POST /api/v1/faskes`, `PATCH .../quarantine`)** | DENY (`401`) | DENY (`403`) | DENY (`403`) | DENY (`403`) | **ALLOW** | `RSK-01`, `RSK-05` |

---

## 2. Hasil Uji Akses Riil per Peran (10 Positif vs 10 Negatif — Seimbang 100%)

Sesuai ketentuan KKS: **jumlah uji akses negatif (10 ditolak) sama banyaknya dengan jumlah uji akses positif (10 diizinkan)**. Seluruh 20 pengujian memanggil langsung fungsi produksi `proxy()` (`proxy.ts`), guard server `requireSession()` & `requireApiSession()`, pencatatan audit `IDOR_BLOCKED`, dan 9 Route Handlers aktual pada **`tests/access-control.test.ts`**.

### 2.1 Keluaran Terminal Asli Vitest (`npx vitest run tests/access-control.test.ts --reporter=verbose`)

```text
 RUN  v5.0.4 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P01. Positif [Network Boundary]: proxy.ts meneruskan permintaan /pasien/rekam-medis dengan cookie sesi sah 2ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P02. Positif [Pasien]: Pasien P-101 diizinkan membaca berkas RME miliknya sendiri via GET /api/v1/medical-records/REC-001 3ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P03. Positif [Pasien]: Pasien P-101 diizinkan mengakses daftar tanggungan keluarganya via GET /api/v1/patients/me/family-members 1ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P04. Positif [Pasien]: Pasien P-101 diizinkan mencabut izin akses RME miliknya via POST /api/v1/access-grants/GRT-01/revoke 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P05. Positif [Staf Nakes]: Staf STF-01 diizinkan memproses check-in pasien via POST /api/v1/appointments/APT-01/check-in 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P06. Positif [Staf Nakes]: Staf STF-01 diizinkan menugaskan DPJP dengan PIN 6-digit pasien yang cocok 1ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P07. Positif [Dokter DPJP]: Dokter DOC-01 dengan izin consent aktif diizinkan membaca RME pasien P-101 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P08. Positif [Dokter DPJP]: Dokter DOC-01 diizinkan mengunduh citra medis terenkripsi via GET /api/attachments?id=IMG-01 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P09. Positif [Admin Regulator]: Admin ADM-01 diizinkan mendaftarkan faskes baru via POST /api/v1/faskes 1ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > P10. Positif [Admin Regulator]: Admin ADM-01 diizinkan mengaktifkan Ransomware Kill-Switch via PATCH /api/v1/faskes/FAS-01/quarantine 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N01. Negatif [Tanpa Sesi]: proxy.ts menolak akses /admin/siem-monitor tanpa cookie sesi (307 Redirect ke /login) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N02. Negatif [Tanpa Sesi]: GET /api/v1/medical-records/REC-001 tanpa sesi ditolak 401 Unauthorized (RFC 9457) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N03. Negatif [Pasien — BFLA]: Pasien P-101 dilarang mengaktifkan Kill-Switch faskes (403 Forbidden + Log IDOR_BLOCKED) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N04. Negatif [Pasien — BOLA RME]: Pasien P-101 dilarang membaca berkas RME milik pasien lain P-102 (403 Forbidden + Log IDOR_BLOCKED) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N05. Negatif [Pasien — BOLA Citra]: Pasien P-101 dilarang mengunduh lampiran citra milik pasien lain P-102 (403 Forbidden) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N06. Negatif [Pasien — BOLA Consent]: Pasien P-101 dilarang mencabut izin akses GRT-999 milik pasien P-102 (403 Forbidden) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N07. Negatif [Dokter Non-DPJP — BOLA]: Dokter DOC-02 tanpa consent/encounter aktif dilarang membaca RME P-101 (403 Forbidden) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N08. Negatif [Dokter — BFLA]: Dokter DOC-01 dilarang mengaktifkan Kill-Switch faskes milik Admin (403 Forbidden) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N09. Negatif [Staf Nakes — BFLA Klinis]: Staf STF-01 dilarang menulis rekam medis SOAP via POST /api/v1/medical-records (403 Forbidden) 0ms
 ✓ tests/access-control.test.ts > JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif) > N10. Negatif [Staf Nakes — Anti-Bypass PIN]: Staf STF-01 ditolak menugaskan DPJP jika PIN 6-digit pasien tidak cocok (403 Forbidden) 0ms

 Test Files  1 passed (1)
      Tests  20 passed (20)
   Duration  210ms
```

### 2.2 Ringkasan Kasus Uji (10 Positif vs 10 Negatif)

| ID Uji | Jenis | Aktor Uji | Target Endpoint / Komponen | Hasil Diharapkan | Hasil Aktual | Status |
| :---: | :---: | :--- | :--- | :--- | :--- | :---: |
| **P01** | POSITIF | Pasien (`cookie valid`) | `proxy.ts` $\rightarrow$ `/pasien/rekam-medis` | Diteruskan (`200`) | `200`, tanpa redirect | LULUS |
| **P02** | POSITIF | Pasien (`P-101`) | `GET /api/v1/medical-records/REC-001` | `200 OK` (ciphertext milik sendiri) | `200 OK`, payload dikembalikan | LULUS |
| **P03** | POSITIF | Pasien (`P-101`) | `GET /api/v1/patients/me/family-members` | `200 OK` (daftar tanggungan sendiri) | `200 OK`, 1 data milik `P-101` | LULUS |
| **P04** | POSITIF | Pasien (`P-101`) | `POST /api/v1/access-grants/GRT-01/revoke` | `200 OK`, `isRevoked: true` | `200 OK`, izin dicabut | LULUS |
| **P05** | POSITIF | Staf (`STF-01`) | `POST /api/v1/appointments/APT-01/check-in` | `200 OK`, `WAITING_TRIAGE` | `200 OK`, status berubah | LULUS |
| **P06** | POSITIF | Staf (`STF-01`) | `POST /api/v1/appointments/APT-01/assign-dpjp` (PIN cocok) | `200 OK`, `dpjpId: DOC-01` | `200 OK`, encounter terbit | LULUS |
| **P07** | POSITIF | Dokter (`DOC-01`) | `GET /api/v1/medical-records/REC-001` (ada grant aktif) | `200 OK` | `200 OK` | LULUS |
| **P08** | POSITIF | Dokter (`DOC-01`) | `GET /api/attachments?id=IMG-01` | `200 OK` | `200 OK`, citra `IMG-01` | LULUS |
| **P09** | POSITIF | Admin (`ADM-01`) | `POST /api/v1/faskes` | `201 Created` | `201 Created` | LULUS |
| **P10** | POSITIF | Admin (`ADM-01`) | `PATCH /api/v1/faskes/FAS-01/quarantine` | `200 OK`, `QUARANTINED` | `200 OK`, faskes dikarantina | LULUS |
| **N01** | NEGATIF | Tanpa Sesi | `proxy.ts` $\rightarrow$ `/admin/siem-monitor` | `307 Redirect` ke `/login` | `307` ke `/login?from=...` | LULUS |
| **N02** | NEGATIF | Tanpa Sesi | `GET /api/v1/medical-records/REC-001` | `401 Unauthorized` RFC 9457 | `401` (`application/problem+json`) | LULUS |
| **N03** | NEGATIF | Pasien (`P-101`) | `PATCH /api/v1/faskes/FAS-01/quarantine` (BFLA) | `403 Forbidden` + log `IDOR_BLOCKED` | `403` + audit `IDOR_BLOCKED` | LULUS |
| **N04** | NEGATIF | Pasien (`P-101`) | `GET /api/v1/medical-records/REC-999` milik `P-102` (BOLA) | `403 Forbidden` + log `IDOR_BLOCKED` | `403` + audit `IDOR_BLOCKED` | LULUS |
| **N05** | NEGATIF | Pasien (`P-101`) | `GET /api/attachments?id=IMG-999` milik `P-102` (BOLA) | `403 Forbidden` + log `IDOR_BLOCKED` | `403` + audit `IDOR_BLOCKED` | LULUS |
| **N06** | NEGATIF | Pasien (`P-101`) | `POST /api/v1/access-grants/GRT-999/revoke` milik `P-102` (BOLA) | `403 Forbidden` + log `IDOR_BLOCKED` | `403` + audit `IDOR_BLOCKED` | LULUS |
| **N07** | NEGATIF | Dokter (`DOC-02`) | `GET /api/v1/medical-records/REC-001` tanpa grant/encounter | `403 Forbidden` + log `IDOR_BLOCKED` | `403` + audit `IDOR_BLOCKED` | LULUS |
| **N08** | NEGATIF | Dokter (`DOC-01`) | `PATCH /api/v1/faskes/FAS-01/quarantine` (BFLA) | `403 Forbidden` | `403 Forbidden` | LULUS |
| **N09** | NEGATIF | Staf (`STF-01`) | `POST /api/v1/medical-records` (BFLA Klinis) | `403 Forbidden` | `403 Forbidden` | LULUS |
| **N10** | NEGATIF | Staf (`STF-01`) | `POST /api/v1/appointments/APT-01/assign-dpjp` (PIN salah) | `403 Forbidden` | `403 Forbidden` | LULUS |

---

## 3. Bukti Riil Penyimpanan Kata Sandi dengan Fungsi Hash Lambat (`Bcrypt`)

Seluruh kata sandi pada JagaMedis di-hash memakai pustaka `bcryptjs` dengan faktor kerja **10 putaran salt adaptif (`$2b$10$`)** di `features/auth/session-actions.ts`, `features/auth/register-actions.ts`, `app/api/auth/session/route.ts`, dan `prisma/seed.ts`, tanpa fallback perbandingan *plaintext* (merujuk risiko **`RSK-04`**).

### Keluaran Kueri Riil pada PostgreSQL 17 Lokal (Akun Uji Sintetis Seed — 12 Karakter Akhir Hash Disamarkan)

```text
ADM-01  | admin        | admin  | len=60 | prefix=$2b$10$ | $2b$10$FOgtAtGNdDOjJQZ68ZZysOV.jm.dRJ3u6VR6IWsAi************
DOC-01  | dr_andi      | nakes  | len=60 | prefix=$2b$10$ | $2b$10$WMO/300Kq1VT17VRCgWdauDveJZg3F93YOUwh.YOW************
P-101   | budi         | pasien | len=60 | prefix=$2b$10$ | $2b$10$C1ZEVBR20u.P3k/Usm27yeKR7jNrVjFOCbyK5zvfe************
STF-01  | suster_maya  | staf   | len=60 | prefix=$2b$10$ | $2b$10$HOUqQ6Q.V9zsVtAhRFdm5.LcHQZvuhfLNExIe/WGT************
bcrypt.compare(patient123) = true
bcrypt.compare(wrongpass)  = false
```

- **Validasi Format Modular**: Seluruh baris memiliki panjang persis **60 karakter**, berawalan `$2b$10$` (algoritma Bcrypt versi `2b`, *cost factor* `10`), dan masing-masing baris memiliki *22-character random salt* unik.
- **Anti-Enumerasi (`CWE-204`)**: Apabila akun tidak ditemukan saat login, `features/auth/session-actions.ts` dan `app/api/auth/session/route.ts` tetap menjalankan `bcrypt.compare(password, DUMMY_BCRYPT_HASH)` agar waktu respons konstan dan pesan kesalahan seragam.
