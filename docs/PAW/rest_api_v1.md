# Spesifikasi REST API v1 — JagaMedis (`v0.3.8`)

Dokumen ini mendefinisikan kontrak lengkap REST API berversi (`/api/v1/*`) pada JagaMedis sesuai **RFC 9110 (HTTP Semantics)**, **RFC 9457 (Problem Details for HTTP APIs)**, **OpenAPI 3.1.0**, konvensi **Next.js 16 Route Handlers** (`await context.params`), validasi modular **Zod v4** (`lib/validations/api/*`), serta pemisahan wewenang **4-Role RBAC & Anti-BOLA**.

---

## 1. Konvensi Global API v1

- **Base Path**: `/api/v1` (total **36 Route Handler files** di `app/api/v1/` yang dimodularisasi menjadi **60 handler 1-metode-1-berkas** di `lib/api/handlers/<domain>/<aksi>.ts` + **5 utility/auth routes** di `app/api/` termasuk `/api/auth/[...all]` Better Auth = **41 Route Handlers**).
- **Spesifikasi Mesin-Terbaca**:
  - Endpoint dinamis: `GET /api/v1/openapi.json` ([app/api/v1/openapi.json/route.ts](../../app/api/v1/openapi.json/route.ts), sumber di [lib/api/openapi-spec.ts](../../lib/api/openapi-spec.ts))
  - Berkas statis YAML: [docs/api/openapi.yaml](../api/openapi.yaml)
- **Autentikasi**: Cookie HTTP-Only `better-auth.session_token` bertanda tangan HMAC (TTL 4 jam, custom `bcryptjs` `$2b$10$`) yang diverifikasi oleh Better Auth terhadap tabel PostgreSQL `sessions` melalui `requireApiSession()` ([lib/api/auth.ts](../../lib/api/auth.ts)) dan `ambilSesi()` ([lib/dal.ts](../../lib/dal.ts)).
- **Format Respons Sukses**:
  - `200 OK` / `201 Created`: `{ "data": ... }` (dengan header `Location` pada `201 Created`; pada endpoint koleksi menyertakan `meta` jika terpaginasi).
  - `204 No Content`: body kosong untuk operasi `DELETE` yang sukses.
- **Format Respons Galat (RFC 9457)**:
  - Header wajib: `Content-Type: application/problem+json; charset=utf-8`
  - Struktur body oleh [lib/api/problem.ts](../../lib/api/problem.ts):
    ```json
    {
      "type": "https://jagamedis.id/problems/not-found",
      "title": "Resource Not Found",
      "status": 404,
      "detail": "Faskes dengan ID 'FAS-999999' tidak ditemukan di direktori nasional JagaMedis.",
      "instance": "/api/v1/faskes/FAS-999999"
    }
    ```
  - Galat validasi (`422 Unprocessable Entity` / `400 Bad Request`) menyertakan field tambahan `errors: [{ field, message, code }]`.
- **Validasi Parameter Path Dinamis (Next.js 16)**:
  - Setiap Route Handler dengan segmen `[id]` wajib melakukan `const { id } = await context.params` lalu memvalidasi formatnya melalui `validatePathId()` (`^[A-Za-z0-9_-]{3,36}$`) sebelum kueri Prisma dieksekusi.
- **Pemetaan Kode Status Standar**:
  - `400 Bad Request`: body bukan JSON valid (`invalid-json`), query invalid, atau parameter `[id]` berformat ilegal (`invalid-path-param`).
  - `401 Unauthorized`: tidak ada sesi aktif / sesi kedaluwarsa / kredensial salah.
  - `403 Forbidden`: pelanggaran RBAC, BOLA/IDOR (otomatis dicatat ke `security_audit_logs`), PIN 6-digit salah, akun belum terverifikasi, atau faskes berstatus `QUARANTINED`.
  - `404 Not Found`: resource tidak ada (`findUnique === null` atau Prisma `P2025`).
  - `405 Method Not Allowed`: metode dilarang secara eksplisit dengan header `Allow` (`PUT`/`DELETE` pada `/api/v1/medical-records/[id]` demi sifat *immutable* Permenkes No. 24/2022).
  - `409 Conflict`: duplikasi kunci unik (`P2002`), larangan hapus relasi aktif (`P2003` / `onDelete: Restrict`), atau transisi status klinis/rujukan ilegal.
  - `422 Unprocessable Entity`: JSON valid tetapi field/enum/tanggal-waktu/kriptografi AEAD-HMAC tidak memenuhi skema Zod v4.
  - `429 Too Many Requests`: sliding-window rate limiter login terlampaui (disertai header `Retry-After`).

---

## 2. Katalog Lengkap Endpoint Aktif — `/api/v1/*` (36 Route Handlers Modular, Core + Phase B + Better Auth + Ed25519)

### A. Autentikasi Sesi & Spesifikasi OpenAPI
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/auth/session` | Semua | Auth & RBAC (`B-01`) | `200`, `401`, `500` | `app/api/v1/auth/session/route.ts` |
| `POST` | `/api/v1/auth/session` | Publik | Auth & RBAC (`B-01`) | `200`, `400`, `401`, `403`, `422`, `429` (+`Retry-After`), `500` | `app/api/v1/auth/session/route.ts` |
| `DELETE` | `/api/v1/auth/session` | Semua | Auth & RBAC (`B-01`) | `200`, `500` | `app/api/v1/auth/session/route.ts` |
| `GET` | `/api/v1/openapi.json` | Publik | Dokumentasi API (`B-10`) | `200` | `app/api/v1/openapi.json/route.ts` |

### B. Master Faskes, Dokter Praktik, Isolasi Darurat & Layanan Cuaca
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/faskes` | Publik / Semua | `UR-P02`, `UR-A03` | `200`, `400`, `500` | `app/api/v1/faskes/route.ts` |
| `POST` | `/api/v1/faskes` | `admin` | `UR-A03` | `201`, `400`, `401`, `403`, `409`, `422`, `500` | `app/api/v1/faskes/route.ts` |
| `GET` | `/api/v1/faskes/[id]` | Publik / Semua | `UR-P03` | `200`, `400`, `404`, `500` | `app/api/v1/faskes/[id]/route.ts` |
| `PATCH` | `/api/v1/faskes/[id]` | `admin` | `UR-A03` | `200`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/faskes/[id]/route.ts` |
| `DELETE` | `/api/v1/faskes/[id]` | `admin` | `UR-A03` | `204`, `400`, `401`, `403`, `404`, `409`, `500` | `app/api/v1/faskes/[id]/route.ts` |
| `GET` | `/api/v1/faskes/[id]/doctors` | Publik / Semua | `UR-P03` | `200`, `400`, `404`, `500` | `app/api/v1/faskes/[id]/doctors/route.ts` |
| `PATCH` | `/api/v1/faskes/[id]/quarantine` | `admin` | `UR-A03` | `200`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/faskes/[id]/quarantine/route.ts` |
| `GET` | `/api/v1/cuaca` | Publik / Semua | Integrasi Eksternal (Modul 9) | `200`, `503` | `app/api/v1/cuaca/route.ts` |

### C. Alur Kunjungan, Validasi Jadwal, Check-In, Triase & Penugasan DPJP
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/appointments` | Semua (scoped) | `UR-P04`, `UR-S01`, `UR-T02` | `200`, `401`, `422`, `500` | `app/api/v1/appointments/route.ts` |
| `POST` | `/api/v1/appointments` | `pasien`, `staf`, `admin` | `UR-P04`, `UR-S01` | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/appointments/route.ts` |
| `GET` | `/api/v1/appointments/[id]` | Semua (Anti-BOLA) | `UR-P04`, `UR-S01` | `200`, `400`, `401`, `403`, `404`, `500` | `app/api/v1/appointments/[id]/route.ts` |
| `PATCH` | `/api/v1/appointments/[id]` | `pasien`, `staf`, `admin` | `UR-P04` (Zod tanggal & waktu) | `200`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | `app/api/v1/appointments/[id]/route.ts` |
| `DELETE` | `/api/v1/appointments/[id]` | `pasien`, `staf`, `admin` | `UR-P04` | `204`, `400`, `401`, `403`, `404`, `409`, `500` | `app/api/v1/appointments/[id]/route.ts` |
| `POST` | `/api/v1/appointments/[id]/check-in` | `staf`, `admin` | `UR-S01` | `200`, `400`, `401`, `403`, `404`, `409`, `500` | `app/api/v1/appointments/[id]/check-in/route.ts` |
| `PUT` | `/api/v1/appointments/[id]/triage` | `staf`, `nakes`, `admin` | `UR-S02` | `200`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | `app/api/v1/appointments/[id]/triage/route.ts` |
| `POST` | `/api/v1/appointments/[id]/assign-dpjp` | `staf`, `admin` | `UR-S03`, `UR-P10` | `200`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | `app/api/v1/appointments/[id]/assign-dpjp/route.ts` |

### D. Rekam Medis Zero-Knowledge, Addendum Immutable, Lampiran Citra & Sync Outbox
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/medical-records` | `pasien`, `nakes`, `admin` | `UR-P06`, `UR-T03` | `200`, `401`, `403`, `500` | `app/api/v1/medical-records/route.ts` |
| `POST` | `/api/v1/medical-records` | `nakes` | `UR-T04` | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/medical-records/route.ts` |
| `GET` | `/api/v1/medical-records/[id]` | `pasien`, `nakes`, `admin` | `UR-P06`, `UR-T03` | `200`, `400`, `401`, `403`, `404`, `500` | `app/api/v1/medical-records/[id]/route.ts` |
| `PUT`, `DELETE` | `/api/v1/medical-records/[id]` | Semua | Permenkes 24/2022 Immutable | `405` (`Allow: GET`) | `app/api/v1/medical-records/[id]/route.ts` |
| `POST` | `/api/v1/medical-records/[id]/addenda` | `nakes` | `UR-T09` | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/medical-records/[id]/addenda/route.ts` |
| `GET`, `POST` | `/api/v1/medical-records/[id]/attachments` | `pasien`, `nakes`, `admin` | `UR-P12`, `UR-T07` (`B-05`) | `200`/`201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/medical-records/[id]/attachments/route.ts` |
| `GET` | `/api/v1/attachments/[id]` | `pasien`, `nakes`, `admin` | `UR-P12`, `UR-T07` (`B-05`) | `200`, `400`, `401`, `403`, `404`, `500` | `app/api/v1/attachments/[id]/route.ts` |
| `POST` | `/api/v1/sync/outbox` | `nakes`, `staf` | `UR-T05`, `UR-T06` (`B-06`) | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/sync/outbox/route.ts` |

### E. Kedaulatan Izin (Consent), Break-Glass IGD & Rujukan Digital Lintas Faskes
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/access-grants` | `pasien`, `admin` | `UR-P05`, `UR-P07` | `200`, `401`, `403`, `500` | `app/api/v1/access-grants/route.ts` |
| `POST` | `/api/v1/access-grants` | `pasien` | `UR-P05` | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/access-grants/route.ts` |
| `POST` | `/api/v1/access-grants/[id]/revoke` | `pasien`, `admin` | `UR-P07` | `200`, `400`, `401`, `403`, `404`, `500` | `app/api/v1/access-grants/[id]/revoke/route.ts` |
| `POST` | `/api/v1/break-glass` | `nakes` | `UR-T08`, `UR-A07` (`B-03`) | `201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/break-glass/route.ts` |
| `GET`, `POST` | `/api/v1/referrals` | `nakes`, `staf`, `pasien`, `admin` | `UR-S04`, `UR-T06` (`B-04`) | `200`/`201`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/referrals/route.ts` |
| `GET`, `PATCH` | `/api/v1/referrals/[id]` | `nakes`, `staf`, `pasien`, `admin` | `UR-S04`, `UR-T06` (`B-04`) | `200`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | `app/api/v1/referrals/[id]/route.ts` |

### F. Profil Mandiri Pasien & Tanggungan Keluarga (Family Proxy)
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET`, `PATCH` | `/api/v1/patients/me` | `pasien` | `UR-P08` (`B-02`) | `200`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/patients/me/route.ts` |
| `GET`, `POST` | `/api/v1/patients/me/family-members` | `pasien` | `UR-P11` | `200`/`201`, `400`, `401`, `403`, `422`, `500` | `app/api/v1/patients/me/family-members/route.ts` |
| `PATCH`, `DELETE` | `/api/v1/patients/me/family-members/[id]` | `pasien` | `UR-P11` | `200`/`204`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/patients/me/family-members/[id]/route.ts` |

### G. Verifikasi Regulator (e-KYC & e-KYD), Audit SIEM & Tiket Kendala
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/verifications/kyc` | `admin` | `UR-A01`, `UR-A06` (`B-07`) | `200`, `401`, `403`, `422`, `500` | `app/api/v1/verifications/kyc/route.ts` |
| `PATCH` | `/api/v1/verifications/kyc/[id]` | `admin` | `UR-A01`, `UR-A06` (`B-07`) | `200`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/verifications/kyc/[id]/route.ts` |
| `GET` | `/api/v1/verifications/kyd` | `admin` | `UR-A02`, `UR-A06` (`B-08`) | `200`, `401`, `403`, `422`, `500` | `app/api/v1/verifications/kyd/route.ts` |
| `PATCH` | `/api/v1/verifications/kyd/[id]` | `admin` | `UR-A02`, `UR-A06` (`B-08`) | `200`, `400`, `401`, `403`, `404`, `422`, `500` | `app/api/v1/verifications/kyd/[id]/route.ts` |
| `GET` | `/api/v1/audit-logs` | `pasien` (scoped), `admin` (SIEM + `integrityDigestSha256`) | `UR-P07`, `UR-A04` (`B-09`) | `200`, `401`, `403`, `422`, `500` | `app/api/v1/audit-logs/route.ts` |
| `GET`, `POST` | `/api/v1/trouble-tickets` | Semua (scoped) | `UR-P08`, `UR-A05` | `200`/`201`, `400`, `401`, `422`, `500` | `app/api/v1/trouble-tickets/route.ts` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/trouble-tickets/[id]` | Pemilik / `admin` | `UR-P08`, `UR-A05` | `200`/`204`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | `app/api/v1/trouble-tickets/[id]/route.ts` |

### H. Otorisasi Berlapis Better Auth (Kepemilikan Item & DTO Pengguna Minimal)
| Metode | Path | Peran | ID Kebutuhan | Kode Status | Implementasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET`, `PATCH`, `DELETE` | `/api/v1/items/[id]` | Pemilik (`pemilikId`) / `admin` | Modul 10 / Anti-IDOR (`404`) | `200`/`204`, `400`, `401`, `404`, `409`, `422`, `500` | `app/api/v1/items/[id]/route.ts` |
| `GET` | `/api/v1/pengguna` | `admin` (`pengguna:lihat`) | Modul 10 / DTO Minimal | `200`, `401`, `403` | `app/api/v1/pengguna/route.ts` |

---

## 3. Arsitektur Layanan Internal & Rute Kompatibilitas (`/api/*`)

Untuk mencegah duplikasi logika antara `/api/v1/*` dan rute kompatibilitas lama, seluruh logika bisnis server dipusatkan ke `lib/api/services/` (dengan `import "server-only"`):

| Layanan Server (`lib/api/services/` & `lib/auth.ts`) | Rute Kanonis (`/api/v1/*`) | Rute Infrastruktur / Auth (`/api/*`) | Keterangan |
| :--- | :--- | :--- | :--- |
| `lib/auth.ts` (Better Auth `1.7.30`) | — | `/api/auth/[...all]` (`GET`, `POST`) | Handler resmi Better Auth (`sign-in`, `sign-up`, `sign-out`, `get-session`) dengan custom `bcryptjs` & TTL 4 jam. |
| — | — | `GET /api/health` | Endpoint probe infrastruktur Docker `HEALTHCHECK` (sengaja tidak di-versioning). |
| `lib/api/services/session-service.ts` | `/api/v1/auth/session` (RFC 9457 + `Retry-After`) | `/api/auth/session` (alias kompatibilitas) | Lookup NIK/username/STR/email + Better Auth `signInEmail` (`bcryptjs`) + sliding-window rate limiter + CWE-204 dummy hash. |
| `lib/api/services/attachments-service.ts` | `/api/v1/medical-records/[id]/attachments` & `/api/v1/attachments/[id]` | `/api/attachments` (alias kompatibilitas) | Anti-BOLA citra medis terenkripsi + verifikasi struktur heksadesimal & HMAC. |
| `lib/api/services/outbox-sync-service.ts` | `/api/v1/sync/outbox` (RFC 9457) | `/api/sync/outbox` (alias kompatibilitas) | Sinkronisasi antrean luring PWA + cek karantina faskes + verifikasi HMAC Web Crypto. |

Seluruh item **Phase B (`B-01` s.d. `B-10`)** telah **100% terimplementasi** bersama skema modular Zod v4 (`lib/validations/api/{common,faskes-appointments,clinical-consent,users-admin}.ts`).
