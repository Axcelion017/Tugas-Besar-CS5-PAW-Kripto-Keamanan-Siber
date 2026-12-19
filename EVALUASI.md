# EVALUASI.md — Hasil Evaluasi, Pengujian & Kelaikan Sistem

Dokumen evaluasi pengujian komprehensif komponen kriptografi, antarmuka responsif Next.js, dan postur keamanan *Zero-Trust* Resilio-Health (Milestone `v0.1` dan `v0.2`).

---

## 1. Matriks Skenario Uji Otomatis Kriptografi (`tests/crypto.test.ts` — 11 Skenario)

Pengujian dijalankan pada berkas `tests/crypto.test.ts` menggunakan runtime native W3C Web Crypto API (`npx vitest run tests/crypto.test.ts` — **11/11 lulus**):

| ID Uji | Kategori | Skenario Uji | Masukan | Ekspektasi | Hasil Riil | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UJI-01** | Positif | Enkripsi dan Dekripsi AES-256-GCM + AAD | Plaintext diagnosa medis sintetis + Kunci 256-bit Hex valid + AAD | Plaintext hasil dekripsi identik 100% dengan masukan awal | Plaintext cocok secara byte-by-byte | **LULUS (PASS)** |
| **UJI-02** | Positif | Integritas HMAC-SHA256 Data Asli | Payload klinis + Kunci rahasia | `verifyHMAC()` mengembalikan `true` | Validasi sukses bernilai boolean `true` | **LULUS (PASS)** |
| **UJI-03** | Positif | Pemisahan Kunci Independen HKDF (RFC 5869) | Master Key 256-bit + konteks pasien | `encKeyHex !== macKeyHex`, deterministik, bekerja independen | Sub-kunci terpisah sah untuk AES & HMAC | **LULUS (PASS)** |
| **UJI-04** | Negatif | Deteksi Manipulasi Data (Tampering) | Ciphertext/payload dimodifikasi 1 bit + digest lama | `verifyHMAC()` `false` & dekripsi GCM melempar error | Modifikasi terdeteksi, ditolak *Fail-Closed* | **LULUS (PASS)** |
| **UJI-05** | Negatif | Dekripsi dengan Kunci Salah | Ciphertext sah + `wrongKeyHex` | Dekripsi GCM ditolak keras (`rejects.toThrow()`) | Web Crypto API melempar error tanpa bocor data | **LULUS (PASS)** |
| **UJI-06** | Batas | Dekripsi GCM dengan IV Rusak / Korup | Ciphertext valid + IV `"000000000000000000000000"` | Operasi melempar error (`rejects.toThrow()`) | Web Crypto API melempar `OperationError` (*Fail-Closed*) | **LULUS (PASS)** |
| **UJI-07** | Negatif | Pengikatan Konteks AAD (Anti-*Record Swapping*) | Ciphertext pasien P-101 didekripsi dengan AAD P-999 | Dekripsi gagal karena AAD tidak cocok | Ditolak keras (*Fail-Closed*) | **LULUS (PASS)** |
| **UJI-08** | Positif/Negatif | Enkripsi Citra Biner + HKDF + Web Crypto HMAC | Buffer biner radiologi sintetis + uji tamper 1 byte | Dekripsi biner identik; tamper 1 byte ditolak HMAC & GCM | Citra utuh & tamper ditolak *Fail-Closed* | **LULUS (PASS)** |
| **UJI-09** | Negatif/Batas | Validasi Input Heksadesimal Ketat (`lib/crypto/hex.ts`) | Non-hex (`zzzz`), prefiks `0x`, whitespace, panjang ganjil/salah | Seluruh primitif AES/HMAC/HKDF menolak (*Fail-Closed*) | Bebas koersi `NaN -> 0x00`; seluruh input cacat ditolak | **LULUS (PASS)** |
| **UJI-10** | Keamanan | Verifikasi HMAC Web Crypto `crypto.subtle.verify("HMAC", ...)` | Spy pada `globalThis.crypto.subtle.verify` saat `verifyHMAC` & `verifyHMACBytes` | Terbukti memakai verifikasi *constant-time* Web Crypto | `crypto.subtle.verify` terpanggil dengan algoritma `"HMAC"` | **LULUS (PASS)** |
| **UJI-11** | Negatif/Keamanan | Pemisahan Kunci Konsisten Tanpa Fallback `legacy-aes` | Payload dienkripsi memakai master key mentah tanpa HKDF | `decryptMedicalRecordPayload()` menolak (*Fail-Closed*) | Payload non-HKDF ditolak keras; 0 fallback kunci mentah | **LULUS (PASS)** |

### 1.1 Matriks Uji Kriptografi Kunci Publik `Ed25519` & Siklus Hidup Kunci (`tests/public-key-crypto.test.ts` — 8 Skenario)

Pengujian dijalankan pada `tests/public-key-crypto.test.ts` (`npx vitest run tests/public-key-crypto.test.ts` — **8/8 lulus**):

| ID Uji | Kategori | Skenario Uji | Ekspektasi | Status |
| :--- | :--- | :--- | :--- | :---: |
| **A3-1** | Positif | Pembangkitan `Ed25519`, penandatanganan RME kanonikal, & verifikasi + SHA-256 fingerprint | Tanda tangan 64 byte (128 hex) valid (`true`) & fingerprint 64 hex cocok | **LULUS (PASS)** |
| **A3-2** | Negatif | Modifikasi 1 karakter payload Rujukan/RME | `verifyEd25519()` menolak (`false`, Fail-Closed) | **LULUS (PASS)** |
| **A3-3** | Negatif | Verifikasi tanda tangan Dokter A memakai kunci publik Dokter B | `verifyEd25519()` menolak (`false`) | **LULUS (PASS)** |
| **A3-4** | Negatif/Batas | Tanda tangan bit-flip, non-hex, panjang salah, prefiks `0x`, atau PEM rusak | Ditolak (`false`) tanpa crash/throw | **LULUS (PASS)** |
| **B4-1** | Key Wrapping | `wrapPrivateKeyWithKek` / `unwrapPrivateKeyWithKek` (KEK benar vs KEK salah vs AAD dokter salah) | KEK+AAD cocok berhasil; KEK salah atau AAD cross-doctor ditolak (`rejects.toThrow()`) | **LULUS (PASS)** |
| **B4-2** | Rotasi Kunci | Kontinuitas historis (`signedAt <= rotatedAt` pada kunci `ROTATED` v1 + kunci `ACTIVE` v2) | Keduanya sah (`VERIFIED_HISTORICAL_ROTATED` & `VERIFIED_ACTIVE`) | **LULUS (PASS)** |
| **B4-3** | Negatif Rotasi | Tanda tangan pasca-rotasi (`signedAt > rotatedAt`) pada kunci `ROTATED` | Ditolak (`REJECTED_POST_ROTATION`) | **LULUS (PASS)** |
| **B4-4** | Pencabutan & Kompromi | Kunci `REVOKED` & `COMPROMISED` (`signedAt >= compromisedAt` vs `signedAt < compromisedAt`) | `REVOKED` & pasca-kompromi ditolak; pra-kompromi terklasifikasi `VERIFIED_PRE_COMPROMISE` | **LULUS (PASS)** |

---

## 2. Matriks Pengujian Validasi Formulir Tipe Aman (Zod v4 Vitest)

Pengujian dijalankan pada berkas `tests/validations.test.ts` memvalidasi skema data klinis, autentikasi, triase, dan pasien:

| ID Uji | Kategori | Skenario Uji | Masukan | Ekspektasi | Hasil Riil | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **VAL-01** | Positif | Pengkajian SOAP & Tanda Vital Valid | Data klinis lengkap dalam rentang fisiologis & kotak centang `true` | `PemeriksaanKlinisSchema.safeParse().success === true` | Lolos validasi skema | **LULUS (PASS)** |
| **VAL-02** | Negatif | Keluhan Utama (Subjective) Terlalu Pendek | Teks keluhan `< 10` karakter ("Pusing") | Validasi gagal, pesan batas minimal 10 karakter | Gagal, mengembalikan pesan galat spesifik | **LULUS (PASS)** |
| **VAL-03** | Negatif | Tekanan Darah di Luar Rentang Fisiologis | Sistolik 65 mmHg (di bawah ambang minimal 70) | Validasi gagal, pesan batas rentang 70–250 mmHg | Gagal, mengembalikan pesan galat spesifik | **LULUS (PASS)** |
| **VAL-04** | Negatif | Kode Diagnosis ICD-10 di Luar Enum | `icd10: "INVALID_CODE"` | Validasi gagal, pesan wajib memilih enum sah | Gagal, ditolak oleh Zod Enum | **LULUS (PASS)** |
| **VAL-05** | Batas | Kotak Centang Keabsahan Medikolegal Kosong | `isMedicallyConfirmed: false` | Validasi gagal (Fail-Closed sebelum enkripsi) | Gagal, dokter diwajibkan mencentang konfirmasi | **LULUS (PASS)** |
| **VAL-06** | Positif | Autentikasi Pengguna & Sesi | Kredensial valid NIK/username & password $\ge 6$ karakter | `LoginSchema.safeParse().success === true` | Lolos validasi | **LULUS (PASS)** |
| **VAL-07** | Negatif | Kata Sandi Kurang dari 6 Karakter | `password: "123"` | Validasi gagal, pesan batas minimal 6 karakter | Gagal, kredensial ditolak | **LULUS (PASS)** |
| **VAL-08** | Positif | Pendaftaran Pasien e-KYC Valid | NIK tepat 16 digit angka kependudukan & berkas lengkap | `RegisterPasienSchema.safeParse().success === true` | Lolos validasi | **LULUS (PASS)** |
| **VAL-09** | Negatif | NIK Pasien Kurang dari 16 Digit | NIK 10 digit angka | Validasi gagal, pesan tepat 16 digit angka | Gagal, ditolak regex NIK | **LULUS (PASS)** |
| **VAL-10** | Negatif | Berkas KTP Belum Diunggah | `ktpUploaded: false` | Validasi gagal e-KYC | Gagal, berkas wajib diunggah | **LULUS (PASS)** |
| **VAL-11** | Positif | Pendaftaran Nakes Kredensial Lengkap | NIK 16 digit, STR & SIP valid, berkas terunggah | `RegisterNakesSchema.safeParse().success === true` | Lolos validasi | **LULUS (PASS)** |
| **VAL-12** | Positif | Skema Triase Keperawatan Lengkap | Tanda vital lengkap + triase level `HIJAU` | `TriaseSchema.safeParse().success === true` | Lolos validasi | **LULUS (PASS)** |
| **VAL-13** | Negatif | NIK Walk-in Loket Mengandung Huruf | `nik: "317101ABCD900001"` | Validasi regex NIK gagal | Gagal, karakter non-digit ditolak | **LULUS (PASS)** |
| **VAL-14** | Positif | Penugasan DPJP dengan PIN 6-Digit | `aptId`, `doctorId`, dan PIN 6-digit | `AssignDpjpSchema.safeParse().success === true` | Lolos validasi | **LULUS (PASS)** |
| **VAL-15** | Positif | Pemesanan Jadwal (Booking) & Tiket Kendala | Faskes, dokter, tanggal, jam, keluhan awal | `BookingSchema` & `TroubleTicketSchema` valid | Lolos validasi | **LULUS (PASS)** |
| **VAL-16** | Positif | Perubahan Jadwal (Reschedule) Valid (`RescheduleAppointmentSchema`) | Tanggal mendatang valid + jam operasional `09:30 WIB` | `RescheduleAppointmentSchema.safeParse().success === true` | Lolos validasi server | **LULUS (PASS)** |
| **VAL-17** | Negatif | Reschedule Tanggal Masa Lalu / Kalender Tidak Nyata | `tanggal: "2020-01-01"` & `"2026-02-30"` | Validasi server menolak dengan pesan field `tanggal` | Ditolak Zod (`FutureOrTodayAppointmentDateSchema`) | **LULUS (PASS)** |
| **VAL-18** | Negatif | Reschedule Jam di Luar Jam Operasional (`07:00–21:00`) | `jam: "23:45"` & `"05:00"` | Validasi server menolak dengan pesan field `jam` | Ditolak Zod (`AppointmentTimeSchema`) | **LULUS (PASS)** |
| **VAL-19** | Negatif | PATCH `/api/v1/appointments/[id]` Payload Tanggal/Jam Tidak Valid | Payload API tanggal lampau / jam ilegal | `UpdateAppointmentApiSchema` menolak (`422`) | Ditolak dengan detail error per field | **LULUS (PASS)** |

---

## 3. Matriks Pengujian Fungsional & Keamanan Sistem (Milestone v0.2)

| Area Pengujian | Skenario Uji | Metode & Lingkungan | Hasil Pengujian | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Kompilasi Antarmuka** | Kompilasi produksi 30 rute Next.js App Router | `npm run build` (Turbopack) | Seluruh 30 rute terkompilasi bersih tanpa kesalahan TypeScript | **LULUS (PASS)** |
| **Kualitas Kode** | Analisis statis linter ESLint | `npm run lint` | 0 errors, 0 warnings di seluruh basis kode | **LULUS (PASS)** |
| **Keamanan Sesi & Cookie** | Penerbitan cookie `resilio_session_token` via Server Action | DevTools & Browser Exec | Cookie berstatus `HttpOnly: true`, `SameSite: Lax`, dan terhapus saat logout | **LULUS (PASS)** |
| **Server Action Form** | Eksekusi pipeline 6-tahap `submitPemeriksaanKlinisAction` | Server Action POST | Validasi bentuk & semantik alergi lolos, mutasi RME terenkripsi tersimpan | **LULUS (PASS)** |
| **Pertahanan BOLA/IDOR** | Akses ID tidak terdaftar (`/nakes/periksa/APT-999`, `/pasien/faskes/FAS-999`) | Browser Test & Headless | Menampilkan kartu error 404 terisolasi tanpa membocorkan data entitas lain dan sesi tetap utuh | **LULUS (PASS)** |
| **Protokol Break-Glass** | Pembukaan darurat pasien koma di IGD | Modal Break-Glass | Rekam medis darurat terbuka, alarm High-Severity terkirim ke SIEM Kemenkes | **LULUS (PASS)** |
| **Deteksi Alergi Klinis** | Resep obat memuat alergen pasien (Penicillin) | Text Input Match | Banner merah berkedip seketika saat kata kunci alergen terdeteksi (UR-T10) | **LULUS (PASS)** |
| **Auto-Watermarking** | Unggah KTP & Selfie e-KYC | Canvas API Peramban | Foto otomatis dibubuhi teks watermark permanen sebelum dikirim | **LULUS (PASS)** |
| **Shimmer Skeleton** | Simulasi pemutusan koneksi internet faskes | Banner Status & Skeleton | Banner offline muncul, shimmer effect aktif, data tetap terbaca via IndexedDB | **LULUS (PASS)** |
| **Aksesibilitas Mobile** | Navigasi pada resolusi 375x667 px | Chrome Emulation | Drawer menu responsif, bebas horizontal overflow (`scrollWidth = innerWidth`) | **LULUS (PASS)** |

---

## 4. Temuan, Refaktorisasi & Perbaikan Kritis (Bug Fixes)

1. **Temuan 1: Celah BOLA Fallback `|| list[0]`**:
   - *Masalah*: Saat ID di URL tidak ditemukan, kode lama mengalihkan ke `list[0]`, membocorkan data orang lain.
   - *Perbaikan*: Menghapus seluruh fallback `|| list[0]` dan menggantinya dengan penanganan kartu kesalahan 404 terisolasi di dalam dashboard.
2. **Temuan 2: TypeError `allergies.filter` Undefined**:
   - *Masalah*: Objek pasien tanpa properti `allergies` memicu crash runtime di stasiun kerja dokter.
   - *Perbaikan*: Menerapkan pengecekan defensif `Array.isArray(patient?.allergies) ? patient.allergies : []`.
3. **Temuan 3: Sesi Login Hilang saat Menemui 404**:
   - *Masalah*: Pengalihan paksa server membuang pengguna ke halaman login saat salah mengetik ID.
   - *Perbaikan*: Menyediakan *In-Dashboard Error Boundary* (`app/(dashboard)/error.tsx`) dan 404 global pintar (`app/not-found.tsx`) yang mempertahankan sesi login.
4. **Temuan 4: Animasi Transisi & Skeleton Shimmer**:
   - *Perbaikan*: Mengimplementasikan CSS keyframe `shimmer-effect` dan konvensi resmi Next.js `app/(dashboard)/loading.tsx`.

---

## 4. Kesimpulan Kelaikan Sistem

JagaMedis (sebelumnya Resilio-Health) v0.2 telah memenuhi seluruh kriteria evaluasi integrasi tiga mata kuliah (PAW, Kriptografi, KKS) dan kini telah ditingkatkan tuntas melalui seluruh **Fase 1–4 + Tahap A Auth Hardening (`v0.3.4`, 56/56 Vitest lulus, 36/36 rute + `ƒ Proxy`)** menuju Milestone 3 (`v0.3`) (26 November 2026).

---

## 5. Matriks Verifikasi Quality Gates Fase 1 (`tests/phase1-security-crypto.test.ts`)

Pengujian otomatis tambahan dijalankan pada 26 November 2026 di branch `refactor/fase-1-security-crypto` (total **5 berkas tes, 40/40 lulus 100%**):

| ID Uji | Sub-Fase | Skenario Uji | Standar Acuan | Hasil Riil | Status |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **F1-01** | `F1.1` | Ketahanan sesi persisten PostgreSQL saat cache RAM server dikosongkan (simulasi restart) & pencabutan saat logout | OWASP ASVS V3.2 & NIST SP 800-63B | Sesi pulih dari tabel `sessions` DB dan bernilai `null` pasca-`revokeSessionAsync` | **LULUS (PASS)** |
| **F1-02** | `F1.2` | Penolakan Server Actions sensitif (`toggleFaskesKillSwitch`, `approveKyc`, `revokeAccess`, `getSingleMedicalRecord`) tanpa sesi cookie | OWASP ASVS V4.1.1, V4.2.1 & API1:2023 | 100% ditolak (`401 Unauthorized`), 0 mutasi DB | **LULUS (PASS)** |
| **F1-03** | `F1.2` | Penegakan wajib PIN 6-digit pada `AssignDpjpSchema` (menolak PIN kosong, `undefined`, atau < 6 digit) | OWASP ASVS V2.1 | Seluruh input PIN kosong/cacat ditolak ketat | **LULUS (PASS)** |
| **F1-04** | `F1.3` | Enkripsi RME 2x beruntun menghasilkan IV 96-bit acak berbeda & ciphertext bukan Base64/Hex plaintext | NIST SP 800-38D & RFC 5869 | IV 24-hex unik per simpan, bukan JSON Hex/Base64, dekripsi `hkdf-aead` sukses | **LULUS (PASS)** |
| **F1-05** | `F1.3` | *Fail-Closed* murni pada tamper 1-byte, AAD pasien berbeda, serta penolakan payload static IV / empty HMAC | ISO 27799 & NIST SP 800-38D | Seluruhnya mengembalikan `ok: false` (`HMAC_MISMATCH`/`INVALID_FORMAT`), 0 data palsu tampil | **LULUS (PASS)** |
| **F1-06** | `F1.3` | Verifikasi HMAC *constant-time* (`crypto.subtle.verify`) & pemisahan sub-kunci HKDF citra biner | CWE-208 (NIST SP 800-107) & SP 800-57 | Hex tak valid ditolak aman (`false`); verifikasi biner gagal pada AAD berbeda | **LULUS (PASS)** |
| **F1-07** | `F1.4` | Kelengkapan HTTP Security Headers pada `next.config.ts` | OWASP Secure Headers | `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` aktif | **LULUS (PASS)** |

---

## 6. Matriks Verifikasi Quality Gates Fase 2 (`tests/phase2-end-to-end.test.ts`)

Pengujian integrasi end-to-end lintas 4 peran dijalankan terhadap PostgreSQL 17 pada 26 November 2026 di branch `refactor/fase-2-end-to-end-db` (total **6 berkas tes, 44/44 lulus 100%**):

| ID Uji | Sub-Fase | Skenario Uji | Standar Acuan | Hasil Riil | Status |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **F2-01** | `F2.2`–`F2.4` | Penolakan tanpa sesi (`401`) pada seluruh Server Actions baru Fase 2 (`admin.ts`, `checkIn`, `walkIn`, `getAppointmentForExam`) | OWASP ASVS V4.1.1 & API1:2023 | 100% ditolak (`401 Unauthorized`) sebelum menyentuh basis data | **LULUS (PASS)** |
| **F2-02** | `F2.1`–`F2.4` | Alur End-to-End 4 Peran 100% PostgreSQL: Booking + Auto-Consent $\rightarrow$ Check-In $\rightarrow$ Triase Atomik `MERAH` $\rightarrow$ Assign DPJP ber-PIN $\rightarrow$ Periksa SOAP AEAD $\rightarrow$ Audit SIEM | ISO/IEC 25010 & NISTIR 7804 | Seluruh transisi status (`PENDING_ARRIVAL` $\rightarrow$ `WAITING_TRIAGE` $\rightarrow$ `WAITING_DOCTOR` $\rightarrow$ `IN_EXAMINATION` $\rightarrow$ `COMPLETED`), data triase `MERAH` (SpO2 89%), RME terenkripsi, & log SIEM `WRITE_RME` sinkron 100% di PostgreSQL | **LULUS (PASS)** |
| **F2-03** | `F2.1`/`F2.3`/`F2.4` | Penegakan Kill-Switch Siber (`FaskesStatus.QUARANTINED`) oleh Admin terhadap booking pasien & penulisan RME dokter | ISO 27799 / UR-A03 | Booking pasien dan `submitPemeriksaanKlinisAction` di faskes terkarantina ditolak tegas di server | **LULUS (PASS)** |
| **F2-04** | `F2.1`/`F2.4` | Siklus status e-KYC: pengajuan tidak menimpa `patient.nik` sebelum disetujui & penolakan Admin tersimpan permanen sebagai `REJECTED` | Permenkes / Administrasi | `patient.nik` tetap utuh saat pengajuan `PENDING`; pasca penolakan status `kyc_submissions` & `users` bernilai `REJECTED` beserta `alasanPenolakan` | **LULUS (PASS)** |

---

## 7. Matriks Verifikasi Quality Gates Fase 3 (`tests/phase3-architecture-pwa.test.ts`)

Pengujian otomatis arsitektur modular, kontrak REST HTTP, PWA/IndexedDB, dan sinkronisasi jadwal dijalankan pada 26 November 2026 di branch `refactor/fase-3-architecture-pwa` (total **7 berkas tes, 48/48 lulus 100%**):

| ID Uji | Sub-Fase | Skenario Uji | Standar Acuan | Hasil Riil | Status |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **F3-01** | `F3.3` | Kontrak REST `GET /api/health` dengan pengujian koneksi PostgreSQL langsung (`SELECT 1`) | RESTful HTTP / Docker Healthcheck | Mengembalikan HTTP `200 OK`, `status: "ok"`, `database: "connected"`, beserta `latencyMs` | **LULUS (PASS)** |
| **F3-02** | `F3.3`/`F3.4` | Kontrak REST `POST /api/sync/outbox`: penolakan tanpa sesi (`401`), penolakan tamper HMAC (`422`), dan sinkronisasi berkas terenkripsi AEAD+HMAC sah ke PostgreSQL (`201`) | W3C PWA Background Sync & NIST SP 800-38D | Tanpa sesi `401`, HMAC palsu ditolak `422` (+ log `HMAC_MISMATCH`), payload sah tersimpan ke `medical_records` (`201`) | **LULUS (PASS)** |
| **F3-03** | `F3.3` | Kontrak REST `GET/POST /api/attachments`: validasi `401`, `400`, `404`, `201`, `200`, serta proteksi Anti-BOLA `403` antar pasien | OWASP API1:2023 & RESTful HTTP | Seluruh kode status akurat; pasien `P-102` ditolak `403 Forbidden` saat mencoba mengunduh lampiran pasien `P-101` | **LULUS (PASS)** |
| **F3-04** | `F3.1`/`F3.4` | Validitas `public/manifest.json`, `public/icon.svg`, `public/sw.js`, nol duplikasi `safeRevalidate`, modul tunggal `parsePrescriptionDetail`, & sinkronisasi tanggal jadwal seed | ISO/IEC 25010 & W3C PWA | Manifest & SW valid, 0 duplikasi util, `APT-2026-001` sinkron dengan tanggal hari ini | **LULUS (PASS)** |

---

## 8. Matriks Verifikasi Quality Gates Fase 4 (`tests/phase4-ui-a11y-devops.test.ts`)

Pengujian otomatis kepatuhan WCAG 2.1 AA, *Progressive Disclosure*, isolasi cetak, dan hardening DevOps dijalankan pada 26 November 2026 di branch `refactor/fase-4-ui-a11y-qa` (total **8 berkas tes, 52/52 lulus 100%**):

| ID Uji | Sub-Fase | Skenario Uji | Standar Acuan | Hasil Riil | Status |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **F4-01** | `F4.2` | Penghapusan konflik OS Dark Mode (`globals.css`), dukungan `prefers-reduced-motion: reduce`, dan isolasi cetak A4 `#jagamedis-print-portal` | WCAG 2.1 SC 1.4.3 & 2.3.3 | Tidak ada aturan konflik dark mode; reduced-motion & print isolation aktif | **LULUS (PASS)** |
| **F4-02** | `F4.2` | Pemindaian seluruh berkas `app/`, `features/`, dan `components/` dari dialog pemblokir `window.alert()` / `window.confirm()` | Nielsen #5 & WCAG 2.1 AA | **0 pelanggaran** — seluruh konfirmasi memakai `<ConfirmModal>` | **LULUS (PASS)** |
| **F4-03** | `F4.2` | Kepatuhan atribut WCAG (`role="dialog"`, `aria-modal`, `Escape`, `aria-live`, `#main-content`, `sr-only`, `error.digest`, `<details>` Progressive Disclosure, portal cetak) | WCAG 2.1 Level AA & Nielsen #2 | Seluruh komponen & halaman lulus pengecekan struktural | **LULUS (PASS)** |
| **F4-04** | `F4.3` | Hardening `Dockerfile` (`node:24-alpine`, `USER node`, `HEALTHCHECK`), `docker-compose.yml` (tanpa password hardcode, `cap_drop: ALL`), & `.env.example` | OWASP Docker / CIS Benchmark | Seluruh standar container produksi & higienitas kredensial terpenuhi | **LULUS (PASS)** |

---

## 9. Matriks Verifikasi Riil Tugas 1 & Tugas 2 KKS (`v0.3.5`, 2 Desember 2026)

Pengujian keamanan nyata lintas 5 pilar diverifikasi secara otomatis melalui `./scripts/verify-hardening.sh`, Vitest, PostgreSQL 17, Lima VM Ubuntu 22.04 LTS, Docker Desktop, dan Trivy v0.76.2 pada cabang `Fiksasi-Tugas-1`:

| ID Uji | Pilar KKS | Skenario & Alat Uji Riil | Standar Acuan | Hasil Aktual Terverifikasi | Status |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **KKS-01** | `K1` | 20 uji akses RBAC & Anti-BOLA seimbang (`10 Positif vs 10 Negatif`) pada `tests/access-control.test.ts` | OWASP ASVS V4, API1/API5:2023, RFC 9457 | **20/20 lulus** (`182ms`) memanggil `proxy.ts`, `requireSession()`, `requireApiSession()`, & 9 Route Handlers API | **LULUS (PASS)** |
| **KKS-02** | `K1` | Verifikasi hash kata sandi *slow hashing* pada 4 akun seed di tabel PostgreSQL `users` | OWASP Password Storage, NIST SP 800-63B | 100% `$2b$10$` panjang 60 karakter dengan salt unik per akun; `bcrypt.compare` `true`/`false` tervalidasi | **LULUS (PASS)** |
| **KKS-03** | `K2a` | Hardening Host VM Ubuntu 22.04 LTS (`jagamedis-vm` via Lima `vz`, `Linux 5.15.0-198-generic`, `systemd`) | CIS Ubuntu Benchmark, Peraturan BSSN No. 4/2021 | `sshd -T`: `permitrootlogin no` & `passwordauthentication no`; UFW aktif *default deny*; **Lynis 3.0.7 asli naik `58` (254 tes) $\rightarrow$ `75` (263 tes)** tanpa `skip-test` | **LULUS (PASS)** |
| **KKS-04** | `K2b` | Hardening 3 container (`gateway`, `app`, `db`) & validasi `docker compose config` | CIS Docker Benchmark | Seluruh container non-root (`UID 101`, `UID 1000`, `UID 70`), `cap_drop: ALL`, `no-new-privileges:true`, **port `app` (`3000`) & `db` (`5432`) tidak dipublikasikan** | **LULUS (PASS)** |
| **KKS-05** | `K3` | Pemindaian **Trivy v0.76.2** sebelum (`jagamedis:v0.1-before`) vs sesudah (`jagamedis:sec-0.2`) & SBOM | CycloneDX v1.7, NTIA SBOM | Turun dari **642 kerentanan (13 CRITICAL)** menjadi **0 kerentanan total (`0 CRITICAL`)** pasca patch `next@^16.4.5` & overrides; SBOM CycloneDX 1.7 asli memuat **237 komponen** | **LULUS (PASS)** |
| **KKS-06** | `QA` | Verifikasi lintas pilar `./scripts/verify-hardening.sh`, suite penuh `npx vitest run`, & analisis statis `npm run lint` | ISO/IEC 25010 | **5/5 pilar `verify-hardening.sh` lulus**, **`90/90` Vitest penuh lulus** (`11/11` berkas, `1.17s`), ESLint **0 error / 0 warning** | **LULUS (PASS)** |

---

## 10. Matriks Audit & Verifikasi Perombakan `v0.3.6` (10 Desember 2026)

Verifikasi statis dan unit/mocked offline dijalankan pasca-perombakan API Phase B (`33` `/api/v1/*` + `4` `/api/*`), hardening Kriptografi Tugas 1 & 2, perbaikan PAW Tugas 1 & 2, migrasi `referrals` PostgreSQL (**18 model & 16 enum**), serta isolasi 3-lapisan Client/Server:

| ID Uji | Cakupan Verifikasi | Perintah Eksekusi (Terverifikasi di Lingkungan) | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| **V036-01** | Validasi Skema & Generate Prisma 7 (18 model & 16 enum) | `npx prisma validate && npx prisma generate` | Skema valid & Prisma Client v7.10.1 terbangun bersih | **LULUS (PASS)** |
| **V036-02** | Analisis Statis ESLint 9 & TypeScript Compiler | `npm run lint && npx tsc --noEmit` | **0 error, 0 warning** pada seluruh berkas | **LULUS (PASS)** |
| **V036-03** | Uji Unit Kriptografi (Strict Hex, Web Crypto HMAC, Pure HKDF) | `npx vitest run tests/crypto.test.ts` | **11/11 lulus** | **LULUS (PASS)** |
| **V036-04** | Uji Validasi Zod v4 (termasuk Reschedule Tanggal & Jam) | `npx vitest run tests/validations.test.ts` | **19/19 lulus** | **LULUS (PASS)** |
| **V036-05** | Uji Aksesibilitas `/login`, Zero `<label>` Yatim, & `features/` `<= 350` LOC | `npx vitest run tests/phase4-ui-a11y-devops.test.ts` | **5/5 lulus** (42/42 berkas `features/` $\le 341$ LOC) | **LULUS (PASS)** |
| **V036-06** | Uji Kontrak REST API v1 Core + Phase B (`B-01`..`B-10`, `405`, OpenAPI 3.1) | `npx vitest run tests/v035-rest-api-v1.test.ts tests/api-v1-phase-b.test.ts` | **27/27 lulus** (`19` Core + `8` Phase B) | **LULUS (PASS)** |
| **V036-07** | Uji RBAC/Anti-BOLA 20 Skenario & 5 Pilar Hardening KKS | `./scripts/verify-hardening.sh` | **20/20 RBAC lulus** & **5/5 pilar PASS** | **LULUS (PASS)** |
| **V036-08** | Uji Layanan Cuaca Eksternal & Route `/api/v1/cuaca` | `npx vitest run tests/api/cuaca.test.ts tests/eksternal/cuaca.test.ts` | **6/6 lulus** (`2` API + `4` eksternal) | **LULUS (PASS)** |
| **V036-09** | Uji Integrasi PostgreSQL Penuh (`16` berkas), Redocly OpenAPI Lint, `npm run build`, & Lighthouse Accessibility | Dijalankan langsung oleh pengguna di lingkungan lokal ([PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md](docs/PANDUAN_GIT_TAG_DAN_PENGUJIAN_V0.2.md)) | Menunggu eksekusi lokal pengguna (tanpa data fiktif) | **SIAP UJI LOKAL** |

---

## 11. Matriks Verifikasi Modul 10 — Autentikasi Better Auth & Otorisasi Berlapis (11 Desember 2026)

Pengujian dijalankan pada branch `praktikum/modul-10` terhadap server lokal (`localhost:3000`) dan basis data uji PostgreSQL (`produk_test`):

| ID Uji | Cakupan Verifikasi | Perintah / Endpoint | Hasil Aktual Terverifikasi | Status |
| :--- | :--- | :--- | :--- | :---: |
| **M10-01** | Instalasi `better-auth` & Migrasi Skema (`22` model) | `npm ls better-auth && npm run db:test` | `better-auth@1.7.30` (`0` CVE), migrasi `20261211084401_auth_dan_pemilik` sukses pada DB dev & uji | **LULUS (PASS)** |
| **M10-02** | Anti-Injeksi Peran (`input: false`) & Promosi CLI Admin | `POST /api/auth/sign-up/email` (`role: "ADMIN"`) & `npx tsx prisma/jadikan-admin.ts` | `injeksi@contoh.test` tersimpan sebagai `PENGGUNA`; `admin@contoh.test` dipromosikan ke `ADMIN` | **LULUS (PASS)** |
| **M10-03** | Pengalihan Optimistik `proxy.ts` & Uji Cookie Palsu di DAL | `GET /dasbor` (tanpa cookie & cookie palsu) | Tanpa cookie `307 -> /masuk`; cookie palsu ditolak `sesiWajib()` (`NEXT_REDIRECT -> /masuk`) | **LULUS (PASS)** |
| **M10-04** | Akses Berbasis Peran (`GET /api/v1/pengguna`) | `curl -i` (Tamu, `PENGGUNA`, `ADMIN`) | Tamu `401`, `PENGGUNA` `403`, `ADMIN` `200` (DTO minimal `{ id, name, email, role }`) | **LULUS (PASS)** |
| **M10-05** | Matriks Akses API & Server Action + Uji Regresi IDOR | `npx vitest run` & simulasi `cakupanItem -> {}` | **18/18 berkas (139/139 tes) lulus**; uji regresi menangkap IDOR (`expected 204 to be 404`) | **LULUS (PASS)** |
| **V037-01** | Unifikasi Penuh Better Auth (`20` model, `40` Route Handlers, hapus `sessionStore.ts`) | `npx prisma migrate deploy && npm run db:test && npx tsc --noEmit && npm run lint && npx vitest run` | **0 error TS/ESLint**, **18/18 berkas Vitest (139/139 tes) lulus** memakai cookie `better-auth.session_token` bertanda tangan HMAC + custom `bcryptjs` + TTL 4 jam | **LULUS (PASS)** |
