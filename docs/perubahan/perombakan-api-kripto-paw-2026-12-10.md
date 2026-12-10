# Catatan Perubahan Menyeluruh — Perombakan REST API v1, Hardening Kriptografi, & Perbaikan PAW (`v0.3.6`)

- **Tanggal**: 10 Desember 2026
- **Branch Kerja**: `Fiksasi-Tugas-2`
- **Cakupan**: Pemenuhan penuh REST API v1 Phase B (`B-01`..`B-10`), migrasi rujukan lintas faskes 100% PostgreSQL (`referrals`), isolasi tegas batas Client-Side vs Server-Side vs Isomorphic Shared, tindak lanjut umpan balik dosen **Kriptografi Tugas 1 & 2** dan **PAW Tugas 1 & 2**, audit pasca-perbaikan, serta sinkronisasi dokumentasi penuh (tanpa VPS/deploy dan tanpa eksekusi `git commit`/`git tag` otomatis).

---

## 1. Pemetaan Umpan Balik Dosen & Rencana Perombakan

| Sumber | Permintaan / Temuan | Implementasi Aktual | Berkas Utama |
| :--- | :--- | :--- | :--- |
| **Kriptografi Tugas 1** | Gunakan Web Crypto untuk verifikasi HMAC & perketat validasi input heksadesimal | Menambahkan validator hex ketat *Fail-Closed* (`^[0-9a-fA-F]+$`, panjang genap & ukuran byte eksak, menghilangkan koersi `NaN -> 0x00`) dan menegakkan `crypto.subtle.verify("HMAC", ...)` di seluruh fungsi verifikasi teks & biner | `lib/crypto/hex.ts`, `lib/crypto/hmac.ts`, `lib/crypto/aes.ts`, `lib/crypto/index.ts` |
| **Kriptografi Tugas 2** | Terapkan pemisahan kunci secara konsisten, perketat validasi heksadesimal, & gunakan Web Crypto HMAC | Menghapus cabang fallback `legacy-aes` (penggunaan ulang master key mentah) secara permanen sehingga `HKDF-SHA256` (`extractable: false`) berlaku 100% konsisten untuk SOAP maupun citra medis biner (termasuk seed `medicalImages`) | `lib/crypto/hkdf.ts`, `features/medical-records/crypto-service.ts`, `features/medical-records/exam/useExamForm.ts`, `prisma/seed.ts` |
| **PAW Tugas 1** | Hubungkan `<label>` dengan kolom pada formulir login & audit ulang aksesibilitas | Menambahkan `<main id="main-content">`, `<nav>`, pasangan `<label htmlFor>` -> `id`, `aria-invalid`, `aria-describedby`, `role="alert"` pada `/login` serta menihilkan seluruh `<label>` yatim di seluruh halaman auth/dasbor; menyediakan panduan re-audit Lighthouse mandiri | `app/(auth)/login/page.tsx`, `app/(auth)/register/*/page.tsx`, `app/(auth)/verifikasi-pending/page.tsx`, `app/(dashboard)/admin/faskes/page.tsx`, `app/(dashboard)/nakes/pasien-lookup/page.tsx`, `app/(dashboard)/staf/rujukan/page.tsx`, `docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md` |
| **PAW Tugas 2** | Tambahkan validasi Zod pada perubahan jadwal agar tanggal & waktu tetap diperiksa di server | Menambahkan `RescheduleAppointmentSchema`, `FutureOrTodayAppointmentDateSchema` (validasi kalender nyata + larangan tanggal lampau WIB), `AppointmentTimeSchema` (`07:00–21:00`), serta penegakan server pada Server Action & REST API + tampilan `fieldErrors` | `lib/validations/patient.ts`, `lib/validations/api/faskes-appointments.ts`, `features/appointments/reschedule-actions.ts`, `app/api/v1/appointments/[id]/route.ts`, `app/(dashboard)/pasien/booking/page.tsx` |
| **Restrukturisasi API & Phase B (`B-01`..`B-10`)** | Lengkapi seluruh API v1 yang dibutuhkan & tercatat beserta OpenAPI 3.1 | Membangun seluruh 16 Route Handlers baru di `/api/v1/*` (total **33 `/api/v1/*` + 4 `/api/*` = 37 Route Handlers**), memusatkan layanan di `lib/api/services/`, memodularisasi Zod di `lib/validations/api/*`, menambah `405` immutability RME, dan digest SHA-256 pada SIEM Admin | `app/api/v1/{auth/session,faskes/[id]/doctors,patients/me,break-glass,referrals,medical-records/[id]/attachments,attachments/[id],sync/outbox,verifications/kyc,verifications/kyd,audit-logs,openapi.json}/route.ts`, `lib/api/services/*`, `lib/api/openapi-spec.ts` |
| **Eliminasi `localStorage` Rujukan** | Pindahkan data rujukan lintas faskes ke PostgreSQL | Menambahkan model `Referral` (`referrals`), enum `ReferralUrgency` & `ReferralStatus` (**18 model & 16 enum**), migrasi `20261210070000_add_referrals_table`, 2 seed idempoten, `features/referrals/referral-actions.ts`, serta memperbarui `/staf/rujukan` & `/nakes/rujukan` | `prisma/schema.prisma`, `prisma/migrations/20261210070000_add_referrals_table/migration.sql`, `features/referrals/referral-actions.ts`, `lib/actions/referral.ts`, `app/(dashboard)/{staf,nakes}/rujukan/page.tsx` |
| **Isolasi Client/Server & Modularitas `<= 350` LOC** | Pisahkan batas client-side vs server-side secara tegas & jaga modularitas | Menambahkan `import "server-only"` di seluruh modul server, memisahkan `lib/db/prisma-client.ts` (CLI) vs `lib/db/prisma.ts` (server-only), `lib/auth/types.ts` (shared), `lib/client/session.ts` (client), `prisma/fixtures/demo-users.ts` (server fixtures), `demoLoginByRoleServerAction`, menghapus folder yatim `lib/validation/`, serta memecah berkas `features/` hingga 100% (42/42 berkas) $\le 350$ baris (maks. 341 baris) | `lib/client/session.ts`, `lib/auth/types.ts`, `lib/db/prisma-client.ts`, `lib/server/server-only-noop.ts`, `prisma/fixtures/demo-users.ts`, `features/medical-records/addendum-helpers.ts`, `features/appointments/reschedule-actions.ts` |

---

## 2. Hasil Verifikasi Statis & Unit/Mocked Offline (Terverifikasi di Sandbox)

- `npx prisma validate && npx prisma generate`: **PASS** (18 model & 16 enum).
- `npm run lint`: **PASS** (`0` error, `0` warning).
- `npx tsc --noEmit`: **PASS** (`0` error).
- Pengujian unit & mocked offline Vitest (**8 berkas / 88 skenario**):
  - `tests/crypto.test.ts`: **11/11 PASS**
  - `tests/validations.test.ts`: **19/19 PASS**
  - `tests/phase4-ui-a11y-devops.test.ts`: **5/5 PASS** (termasuk audit `<main>`/`htmlFor` `/login`, zero `<label>` yatim global, & `features/` `<= 350` LOC)
  - `tests/v035-rest-api-v1.test.ts`: **19/19 PASS**
  - `tests/api-v1-phase-b.test.ts`: **8/8 PASS**
  - `tests/access-control.test.ts`: **20/20 PASS** (via `./scripts/verify-hardening.sh`)
  - `tests/api/cuaca.test.ts`: **2/2 PASS**
  - `tests/eksternal/cuaca.test.ts`: **4/4 PASS**
- `./scripts/verify-hardening.sh`: **5/5 pilar PASS**.
- Pengujian integrasi PostgreSQL (`npx prisma migrate deploy`, `npx prisma db seed`, full `npx vitest run` 16 berkas), `npx @redocly/cli lint docs/api/openapi.yaml`, `npm run build`, dan re-audit Chrome Lighthouse Accessibility diserahkan untuk dijalankan langsung oleh pengguna mengikuti [docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md](../PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md).
