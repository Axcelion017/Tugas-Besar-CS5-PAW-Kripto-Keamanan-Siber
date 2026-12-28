# Catatan Perubahan — Fase 0 Final Project `v1.0`: Pembersihan `C1` & Refactor SOLID `R1.5`

- **Branch**: `final-project/v1.0`
- **Tanggal**: 29 Desember 2026
- **Keputusan Terkait**: `KEP-02` (`C1` — Pembersihan aman tanpa menyentuh artefak penilaian) & `KEP-06` (`R1.5` — Hybrid SOLID Optimal + pola kebersihan struktur direktori)
- **Acuan Rencana**: [rencana-final-project-v1.0.md](../perencanaan/rencana-final-project-v1.0.md)

---

## 1. Pembersihan Aman (`C1`)

Berkas sementara/duplikat yang tidak dirujuk oleh kode produksi, skrip verifikasi, maupun rubrik mata kuliah dihapus:

- `notes/` (catatan konsep awal)
- `docs/Latihan1.md` (draft latihan lama)
- `SPECIFICATION.md` (digantikan oleh dokumen resmi di `docs/PAW/`, `docs/cryptography/`, & `docs/KKS/`)
- `docs/image.png` & `docs/PAW/image.png` (aset gambar tak terpakai)
- `docs/api/redoc.html` (duplikat; `docs/api/index.html` tetap dipertahankan)
- Berkas `.DS_Store` lokal macOS

> **Tetap dipertahankan**: `docker/Dockerfile.before`, `docs/api/index.html`, seluruh bukti `security/` Tugas 1–3, seluruh arsip `docs/praktikum/` & `docs/audit/`, serta seluruh 203 pengujian otomatis.

---

## 2. Peta Refactor SOLID (`R1.5` — Batch 1 s.d. Batch 4)

### Batch 1 — Dekomposisi `lib/` & Konsolidasi `features/*/actions.ts`

| Berkas Lama (Sebelum) | LOC Lama | Dekomposisi Baru (Sesudah) | Prinsip SOLID |
|---|---:|---|---|
| `lib/db/mockData.ts` | 942 | `lib/types/{faskes,patient,appointment,medical-record,admin,index}.ts` + `prisma/fixtures/seed-{master,clinical,admin}.ts` + facade `lib/db/mockData.ts` (35 LOC) | SRP, ISP |
| `lib/api/openapi-spec.ts` | 658 | `lib/api/openapi/{meta,components,paths-auth-faskes,paths-clinical,paths-patient-admin,index}.ts` + facade `lib/api/openapi-spec.ts` (4 LOC) | SRP, OCP |
| `lib/crypto/signature.ts` | 329 | `lib/crypto/{pem,canonical-payload,ed25519,key-wrapping}.ts` + facade `lib/crypto/signature.ts` (5 LOC) | SRP |
| `lib/crypto/aes.ts` | 263 | `lib/crypto/{aes-text,aes-binary}.ts` + facade `lib/crypto/aes.ts` (4 LOC) | SRP |
| `lib/actions/{consent,audit,faskes,ticket,triage}.ts` | 111–296 | Dipindah ke `features/{consent,audit,faskes,tickets,triage}/actions.ts` (`"use server"`) + thin re-export di `lib/actions/*` | SRP, DIP |

### Batch 2 — Dekomposisi `components/`

| Berkas Lama (Sebelum) | LOC Lama | Dekomposisi Baru (Sesudah) | Prinsip SOLID |
|---|---:|---|---|
| `components/shared/RoleNav.tsx` | 313 | `components/shared/nav-config.ts` (`ROLE_NAV_CONFIG`) + `RoleNav.tsx` (225 LOC) | OCP, SRP |
| `components/clinical/PrintableMedicalResume.tsx` | 453 | `components/clinical/print/{types.ts,PrintResumeHeader.tsx,PrintResumeClinicalBody.tsx}` + `PrintableMedicalResume.tsx` (111 LOC, mempertahankan `createPortal` & `#jagamedis-print-portal`) | SRP |
| `components/clinical/DoctorCalendarSchedule.tsx` | 424 | `components/clinical/calendar/{calendar-utils.ts,CalendarTimelineView.tsx,CalendarGridView.tsx}` + `DoctorCalendarSchedule.tsx` (175 LOC) | SRP |
| `components/{KartuCuaca,TombolKeluar}.tsx` | 37 / 26 | Dipindah ke `components/shared/{KartuCuaca,TombolKeluar}.tsx` + re-export 1 baris pada lokasi lama | Clean Boundary |

### Batch 3 & Batch 4 — Pemecahan 9 God Pages `> 500 LOC`

| Halaman `app/(dashboard)/` | LOC Lama | LOC Baru | Modul Fitur di `features/` (100% `<= 350 LOC`) |
|---|---:|---:|---|
| `pasien/booking/page.tsx` | 880 | 12 | `features/appointments/booking/{booking-utils,usePatientBooking,BookingFormCard,BookingTicketList,PatientBookingWorkspace}` |
| `pasien/rekam-medis/page.tsx` | 709 | 8 | `features/medical-records/patient-history/{types,DecryptedSoapPanel,PatientRecordCard,PatientHistoryWorkspace}` |
| `pasien/rekam-medis/[recordId]/page.tsx` | 656 | 13 | `features/medical-records/patient-record-detail/{record-detail-mapper,RecordAttributionCards,DecryptedRecordSoapSection,RecordDetailWorkspace}` |
| `pasien/consent/page.tsx` | 695 | 8 | `features/consent/components/{consent-types,useConsentManager,GrantAccessFormCard,GrantListPanel,ConsentManagerWorkspace}` |
| `pasien/audit-log/page.tsx` | 694 | 8 | `features/audit/components/{audit-utils,AuditFilterBar,AuditInboxList,AuditNotificationDetail,PatientAuditWorkspace}` |
| `pasien/profil/page.tsx` | 658 | 13 | `features/auth/profile/{usePatientProfile,PatientMandiriTab,PatientKycTab,PatientProfileWorkspace}` |
| `nakes/pasien-lookup/page.tsx` | 778 | 8 | `features/medical-records/patient-lookup/{types,PatientLookupKpiCards,BreakGlassPanel,PatientLookupTable,PatientLookupWorkspace}` |
| `staf/triase/page.tsx` | 576 | 12 | `features/triage/components/{triage-utils,TriageFormPanel,TriageWorkspace}` |
| `admin/siem-monitor/page.tsx` | 663 | 8 | `features/admin/siem/{siem-utils,SiemFilterControls,SiemEventsTable,SiemMonitorWorkspace}` |

### Batch 5 (Opsi 1) — Pemisahan Fungsional 100% Seluruh 16 Halaman & Komponen Aktif `app/` (`Domain-Driven Boundary`)

Seluruh halaman interaktif tersisa di `app/(auth)/` dan `app/(dashboard)/` dipisahkan berdasarkan batas fungsi domain (bukan sekadar batas LOC) agar `app/` berperan murni sebagai *routing & Server Component shell*, sementara seluruh state, formulir, hook, dan komponen domain terpusat di `features/`:

| Halaman / Komponen `app/` | LOC Lama | LOC Baru | Modul Domain di `features/` (100% `<= 350 LOC`) |
|---|---:|---:|---|
| `(auth)/login/page.tsx` | 305 | 12 | `features/auth/login/{QuickDemoRoleGrid,LoginWorkspace}` |
| `(auth)/register/pasien/page.tsx` | 246 | 8 | `features/auth/register/RegisterPasienWorkspace` |
| `(auth)/register/nakes/page.tsx` | 347 | 8 | `features/auth/register/{useRegisterNakes,RegisterNakesWorkspace}` |
| `(dashboard)/pasien/tiket-kendala/page.tsx` | 265 | 8 | `features/tickets/components/{ticket-constants,PatientTicketForm,PatientTicketsWorkspace}` |
| `(dashboard)/admin/incident-center/page.tsx` | 219 | 8 | `features/tickets/components/AdminIncidentCenterWorkspace` |
| `(dashboard)/nakes/rujukan/page.tsx` | 485 | 8 | `features/referrals/components/{referral-constants,NakesReferralForm,NakesIssuedReferralsList,NakesReferralWorkspace}` |
| `(dashboard)/staf/rujukan/page.tsx` | 331 | 8 | `features/referrals/components/{StafIncomingReferralModal,StafReferralWorkspace}` |
| `(dashboard)/nakes/offline-sync/page.tsx` | 334 | 8 | `features/medical-records/offline-sync/{useOfflineSync,OfflineSyncWorkspace}` |
| `(dashboard)/staf/page.tsx` | 449 | 7 | `features/appointments/admission/{WalkInRegistrationModal,AdmissionQueueTable,StafAdmissionWorkspace}` |
| `(dashboard)/staf/assign-dpjp/page.tsx` | 439 | 7 | `features/appointments/dpjp-assignment/{DpjpQueueSidebar,AssignDpjpFormCard,AssignDpjpWorkspace}` |
| `(dashboard)/nakes/jadwal/page.tsx` | 364 | 7 | `features/appointments/schedule/{weekly-schedule-utils,WeeklyScheduleGrid,WeeklyScheduleWorkspace}` |
| `(dashboard)/pasien/faskes/FaskesCatalogClient.tsx` | 408 | *(dipindah)* | `features/faskes/components/{faskes-formatters,FaskesCatalogCard,FaskesCatalogClient}` (`page.tsx` tetap 44 LOC dengan `<Suspense>` + `connection()`) |
| `(dashboard)/pasien/faskes/[faskesId]/page.tsx` | 284 | 13 | `features/faskes/components/FaskesDetailWorkspace` |
| `(dashboard)/admin/faskes/page.tsx` | 344 | 7 | `features/faskes/admin/{AdminFaskesTable,AdminFaskesWorkspace}` |
| `(dashboard)/admin/page.tsx` | 231 | 7 | `features/admin/overview/AdminOverviewWorkspace` |
| `(dashboard)/admin/verifikasi-kyc/page.tsx` | 355 | 7 | `features/admin/verifications/{KycPreviewModal,VerificationRejectModal,KycVerificationWorkspace}` |
| `(dashboard)/admin/verifikasi-kyd/page.tsx` | 294 | 7 | `features/admin/verifications/{Ed25519KeyRegistryTable,VerificationRejectModal,KydVerificationWorkspace}` |

- **Pembersihan Impor Tipe Domain**: 100% impor tipe pada `app/`, `components/`, `features/`, dan `lib/` kini merujuk ke `@/lib/types` (**0 impor tersisa ke `@/lib/db/mockData`**; `lib/db/mockData.ts` tetap dipertahankan sebagai *backward-compatibility facade*).
- **Eliminasi Duplikasi UI**: Berbagi komponen & utilitas lintas layar seperti `formatFaskesType` (`features/faskes/components/faskes-formatters.ts`) dan `VerificationRejectModal` (`features/admin/verifications/VerificationRejectModal.tsx`).

### Penambahan Indeks Direktori & Smoke Test Operasional

- `security/README.md`, `docs/evaluasi/README.md`, & `docs/ciptaan/README.md`: panduan cepat isi direktori bukti keamanan, evaluasi, dan pencatatan ciptaan.
- `scripts/smoke-test.mjs`: skrip Node.js 1-perintah untuk memverifikasi `/api/health`, 6 header keamanan + HSTS, endpoint publik `/api/v1/faskes`, `/api/v1/openapi.json`, `/api/v1/cuaca`, serta penolakan Zero-Trust `401` pada `/api/v1/{medical-records,audit-logs,pengguna}`.
- Penyelarasan jalur inspeksi kode sumber pada `tests/phase4-ui-a11y-devops.test.ts`, `tests/v034-auth-hardening-ux.test.ts`, dan `tests/v035-kyd-register-ui.test.ts`.

---

## 3. Hasil Verifikasi Nyata (Quality Gates)

Seluruh pemeriksaan dijalankan secara langsung setelah perubahan selesai:

| Quality Gate | Perintah | Hasil Terverifikasi |
|---|---|---|
| TypeScript Strict Check | `npx tsc --noEmit` | **0 error** |
| ESLint v9 + React 19 Compiler | `npm run lint` | **0 error, 0 warning** |
| Audit Ukuran & Batas Domain | Skrip Node LOC + `grep` | **0 berkas kode `> 500 LOC`** (`app/`, `components/`, `features/`, `lib/`); **0 berkas `features/` `> 350 LOC`**; **0 impor `@/lib/db/mockData`** di kode produksi |
| Audit Rahasia Kode Sumber | `gitleaks dir` (`app`, `features`, `components`, `lib`, `prisma/fixtures`, `scripts`) | **0 kebocoran (`no leaks found`)** |
| Unit & Integrasi DAL (`produk_test`) | `npm run test:run` | **6/6 berkas, 48/48 tes lulus** (`1.77s`) |
| Suite Regresi & Keamanan Penuh | `npm run test:legacy` | **20/20 berkas, 155/155 tes lulus** (`39.98s`) |
| Total Pengujian Otomatis | Gabungan `test:run` + `test:legacy` | **26/26 berkas, 203/203 tes lulus (100%)** |
| Production Build (`Next.js 16.5.3`) | `npm run build` | **60/60 halaman & rute lulus (`exit 0`, compile `958ms`)** |
