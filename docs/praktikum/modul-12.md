# Dokumen Teknis Modul 12 — Pengujian Otomatis

- **Nama/NIM**   : Michael Alexander Newton (105224017)
- **Repositori** : https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber
- **Branch**     : `praktikum/modul-12`
- **Proyek**     : JagaMedis — Hospital Information System (Next.js `16.4.5`, Prisma ORM `7.10.1`, PostgreSQL `17`, Better Auth `1.7.30`, Zod `4.6.7`, Vitest `5.1.2`, Playwright `@playwright/test`, Node.js `v24.21.0`)

---

## 1. Strategi Pengujian

Pengujian otomatis pada JagaMedis diselaraskan langsung dengan rancangan **Tugas Pendahuluan Modul 12** ke dalam tiga lapisan piramida pengujian (**Unit**, **Integrasi DAL**, dan **End-to-End Browser/HTTP**) agar umpan balik logika validasi, rate limiting, dan otorisasi berjalan dalam milidetik, sementara kueri PostgreSQL nyata dan cookie autentikasi Better Auth diverifikasi secara end-to-end.

### 1.1 Pemetaan Entitas Modul 12 ke Kode Aktual JagaMedis

| Konsep di Modul 12 | Implementasi Aktual di JagaMedis | Berkas Terkait |
| :--- | :--- | :--- |
| Entitas `Item` | Model `Faskes` (`pemilikId`, ID string `FAS-9001`, `FAS-9002`) | `prisma/schema.prisma`, `lib/layanan/item.ts` |
| Skema Validasi (`lib/skema.ts`) | `SkemaBuatItem` (`z.strictObject`, `.trim()` sebelum `.min(3)`) & `PemeriksaanKlinisSchema` (8 kasus batas SOAP & ICD-10 sesuai TP) | `lib/validations/item.ts`, `lib/validations/item.test.ts`, `lib/validations/clinical.ts`, `lib/validations/clinical.test.ts` |
| Rate Limit & Anti-Enumeration | `checkRateLimit()`, `resetRateLimit()`, `UNIFORM_LOGIN_ERROR`, `normalizeRole()` | `lib/auth/rateLimit.ts`, `lib/auth/rateLimit.test.ts` |
| Matriks Akses (`lib/otorisasi.ts`) | `IZIN`, `boleh()`, `cakupanItem()` (`PENGGUNA`, `ADMIN`) | `lib/otorisasi.ts`, `lib/otorisasi.test.ts` |
| Server Action (`app/item/aksi.ts`) | `buatItem()` & `hapusItem()` | `app/dasbor/actions.ts`, `app/dasbor/actions.test.ts` |
| DAL Item | `daftarItemMilik`, `ambilItemMilik`, `buatItemMilik`, `hapusItemMilik` | `lib/layanan/item.ts`, `tests/integrasi/dal-item.test.ts` |
| Halaman Masuk | `/login` (`NIK / Username / Email`, `Kata Sandi (Password)`) | `app/(auth)/login/page.tsx`, `e2e/auth.setup.ts` |
| Formulir Tambah & Katalog | `/admin/faskes` → tabel Master Faskes & katalog `/pasien/faskes` | `app/(dashboard)/admin/faskes/page.tsx`, `e2e/item.spec.ts` |
| Endpoint Kontrol Akses | `POST /api/v1/faskes`, `PATCH /api/v1/faskes/FAS-9001/quarantine`, `GET /api/v1/pengguna`, `GET /api/v1/items/FAS-9002` | `lib/api/handlers/**`, `e2e/akses.spec.ts` |

### 1.2 Matriks Strategi Pengujian 4 Fitur Inti (Selaras Tugas Pendahuluan)

| Fitur Inti | Unit Test (Vitest `unit`) | Integrasi (Vitest `integrasi` + `produk_uji` / suite legacy) | End-to-End (Playwright + `next start :3100`) | Skenario Negatif Utama | Alasan Pemilihan Lapisan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Autentikasi Sesi & Proteksi Brute-Force (Better Auth + Rate Limit)** | `lib/auth/rateLimit.test.ts` menguji `checkRateLimit()` jendela waktu geser (fake timers), `resetRateLimit()`, `normalizeRole()`, dan `UNIFORM_LOGIN_ERROR` / `DUMMY_BCRYPT_HASH` tanpa menyentuh DB. | `tests/fixture.ts` & `tests/v034-auth-hardening-ux.test.ts` memverifikasi registrasi `auth.api.signUpEmail`, hash `bcryptjs` (`$2b$10$`), sesi PostgreSQL, dan HTTP `429`. | `e2e/auth.setup.ts` login nyata via `/login` untuk 3 akun (`pengguna1`, `pengguna2`, `admin`) & menyimpan `storageState`; `e2e/akses.spec.ts` menguji tamu ke `/admin/faskes` → redirect `/login` dan `POST /api/v1/faskes` → `401`. | Kata sandi salah / akun tidak ada (pesan seragam `CWE-204`), brute-force `429`, akses halaman terproteksi tanpa cookie, mutasi API tanpa login (`401` + baris DB tidak bertambah). | Logika sliding-window paling cepat dan deterministik diuji dengan fake timers pada lapisan Unit, sementara cookie `HttpOnly` dan redirect `proxy.ts` hanya valid diuji pada browser & server produksi (E2E). |
| **2. Pemeriksaan Klinis SOAP (`PemeriksaanKlinisSchema`), Enkripsi AEAD+HMAC & Ed25519** | `lib/validations/clinical.test.ts` menjalankan seluruh **8 kasus nilai batas** `PemeriksaanKlinisSchema` dari Tugas Pendahuluan (normal, lower/upper boundary, below min, above max, tipe non-integer, enum ICD-10 ilegal, `isMedicallyConfirmed: false`); kriptografi diuji pada `tests/crypto.test.ts` & `tests/public-key-crypto.test.ts`. | Integrasi penyimpanan RME terenkripsi, addendum, dan penolakan `405` terverifikasi pada suite integrasi `tests/v035-rest-api-v1.test.ts` & `tests/phase2-end-to-end.test.ts`. | Alur lintas peran dan verifikasi tampilan pada server produksi Next.js 16 (termasuk isolasi RME/katalog lintas sesi `storageState`). | `subjective` < 10 karakter setelah `.trim()`, tanda vital pecahan / di luar rentang fisiologis, `icd10: "Z99.9"`, `isMedicallyConfirmed: false`, manipulasi ciphertext/HMAC & `PUT/DELETE` RME (`405`). | Validasi batas numerik/string dan aturan `.refine()` medikolegal dieksekusi <5 ms pada Unit Test, memberi perlindungan awal sebelum data masuk lapisan enkripsi/DB. |
| **3. Katalog Faskes, Kepemilikan Item (`/api/v1/items/[id]`) & Kill-Switch Admin** | `lib/validations/item.test.ts` (`SkemaBuatItem` `z.strictObject` menolak `pemilikId`, `.trim()` sebelum `.min(3)`), `lib/otorisasi.test.ts` (14 kasus matriks `IZIN` & `cakupanItem`), dan `app/dasbor/actions.test.ts` (mock `ambilSesi`, `buatItemMilik`, `hapusItemMilik`, `revalidatePath`). | `tests/integrasi/dal-item.test.ts` membuktikan isolasi kueri PostgreSQL nyata pada `produk_uji` (`daftarItemMilik`, `ambilItemMilik` → `null`, `hapusItemMilik` → `count: 0`) dan proteksi relasi FK. | `e2e/item.spec.ts` (Admin tambah faskes lewat formulir `/admin/faskes` lalu tampil di tabel & katalog `/pasien/faskes`); `e2e/akses.spec.ts` (`pengguna1` → `GET /api/v1/items/FAS-9002` `404`, `GET /api/v1/pengguna` `403`, `PATCH /api/v1/faskes/FAS-9001/quarantine` `403`, `admin` → `200`). | Mass-assignment `pemilikId`, BOLA/IDOR lintas pemilik (`404` anti-enumerasi), BFLA non-admin mengakses endpoint pengguna & Kill-Switch karantina (`403`), hapus berelasi (`P2003`). | Kombinasi 3 lapisan menutup celah secara menyeluruh: Unit menguji skema/matriks/mock aksi, Integrasi membuktikan klausa `WHERE` SQL pada PostgreSQL, E2E membuktikan kontrol akses HTTP dan revalidasi UI nyata. |
| **4. Kunjungan, Triase Staf & Penugasan DPJP ber-PIN 6 Digit** | Validasi skema `BookingSchema`, `TriageSchema`, `UpdateAppointmentApiSchema`, dan `AssignDpjpApiSchema` (PIN 6 digit) pada `tests/validations.test.ts`. | Integrasi transaksi atomik check-in → triase → assign DPJP ber-PIN 6 digit & rollback `onDelete: Restrict` pada `tests/phase2-end-to-end.test.ts` dan `tests/transaction.test.ts`. | Ketersediaan faskes hasil registrasi admin langsung pada katalog pasien `/pasien/faskes` sebagai pintu awal alur pemesanan kunjungan (`e2e/item.spec.ts`). | Booking ke faskes `QUARANTINED` (`403`), PIN 6 digit salah (`403`), tanggal lewat / format jam salah (`422`). | Transaksi multi-tabel dan konstrain FK paling akurat diuji pada lapisan Integrasi PostgreSQL, sementara visibilitas katalog lintas peran diverifikasi melalui browser E2E. |

---

## 2. Konfigurasi dan Data Uji

### 2.1 Konfigurasi Project Vitest (`unit`, `integrasi`) dan Alasan `fileParallelism: false`
Berkas `vitest.config.mts` memisahkan pengujian ke dalam dua project:
- **`unit`**: mencakup `{lib,app,components}/**/*.test.{ts,tsx}` dengan `environment: "jsdom"` dan plugin `@vitejs/plugin-react` untuk pengujian cepat tanpa basis data.
- **`integrasi`**: mencakup `tests/integrasi/**/*.test.ts` dengan `environment: "node"`, `env: loadEnv(mode || "test", process.cwd(), "")`, `setupFiles: ["./tests/setup-integrasi.ts"]`, dan **`fileParallelism: false`**.

Pengujian integrasi dan E2E berbagi satu basis data PostgreSQL nyata (`produk_uji`) yang dibersihkan dan diisi ulang antar kasus uji (`bersihkanDb()` di `beforeEach` dan `npm run db:uji` sebelum E2E). Jika berkas uji dijalankan paralel, proses A dapat menghapus baris milik proses B saat kueri sedang berlangsung sehingga menimbulkan *race condition* dan hasil *flaky*. Dengan `fileParallelism: false` di `vitest.config.mts` dan `workers: 1` serta `fullyParallel: false` di `playwright.config.ts`, urutan eksekusi bersifat deterministik.

### 2.2 Basis Data Terpisah (`produk_uji`) dan Penjaga `DATABASE_URL` Berlapis (`_uji`)
Selaras dengan Bagian 4 Tugas Pendahuluan (isolasi dari basis data pengembangan `resilio_health` untuk mencegah kehilangan data, *data pollution*, dan *flaky tests*) serta aturan praktikum Modul 12 yang mensyaratkan nama basis data memuat `_uji`, target `.env.test` diarahkan ke **`produk_uji`** dengan tiga lapis pengaman:
1. **`scripts/cek-db-uji.ts`**: dijalankan pertama kali pada skrip `npm run db:uji`; keluar dengan kode `1` bila berkas `.env.test` tidak ada atau nama basis data pada `DATABASE_URL` tidak memuat `_uji` (tanpa mencetak URL atau sandi).
2. **`tests/setup-integrasi.ts`**: memuat `vi.mock("server-only", () => ({}))` dan mock aman `next/headers`, melempar galat segera sebelum tes berjalan apabila `DATABASE_URL` tidak memuat `_uji`, serta menutup koneksi dengan `prisma.$disconnect()` di `afterAll`.
3. **`tests/fixture.ts` & `prisma/seed-uji.ts`**: keduanya memanggil penjaga `pastikanBasisDataUji()` sebelum menjalankan `deleteMany()` atau `upsert()`.

### 2.3 Fixture Integrasi dan Seed E2E Sintetis
Seluruh akun dan entitas menggunakan data sintetis (tanpa data pasien/tenaga medis nyata demi kepatuhan UU PDP No. 27/2022 dan Permenkes No. 24/2022) dengan domain lokal uji `@uji.local` dan sandi dari `process.env.SANDI_UJI`:
- **`tests/fixture.ts`**: menyediakan `bersihkanDb()`, `buatAkunUji()` (mendaftarkan akun melalui `auth.api.signUpEmail` lalu memperbarui `role` dan `status: "VERIFIED"` via `prisma.user.update`), serta `buatItemUji()`.
- **`prisma/seed-uji.ts`**: memakai `lib/db/prisma-client.ts` (tanpa mengimpor `server-only` sehingga `import "server-only"` tetap utuh di kode produk `lib/db/prisma.ts`) untuk mengisi 3 akun uji (`pengguna1@uji.local`, `pengguna2@uji.local`, `admin@uji.local`), profil pasien minimal (`PAT-UJI-01`, `PAT-UJI-02`), dan dua item kepemilikan (`FAS-9001` milik `pengguna1`, `FAS-9002` milik `pengguna2`).

### 2.4 `playwright.config.ts`: `setup` Project, `storageState`, dan `webServer`
- **`setup` Project & `storageState` (`e2e/auth.setup.ts`)**: proyek `setup` melakukan login nyata melalui `/login` satu kali untuk `pengguna1`, `pengguna2`, dan `admin`, lalu menyimpan cookie sesi ke `playwright/.auth/<akun>.json` (diabaikan di `.gitignore` agar rahasia sesi tidak terlacak Git). Proyek `chromium` bergantung pada `setup` sehingga skenario E2E langsung memakai sesi yang sah tanpa mengulang proses login berulang kali.
- **`webServer` (`playwright.config.ts`)**: memuat `.env.test` dengan `override: true`, menyuntikkan variabel lingkungan uji (`DATABASE_URL` ke `produk_uji`, `BETTER_AUTH_URL=http://localhost:3100`, `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false`), menjalankan `npm run build && npx next start -p 3100` dengan `timeout: 180_000` ms, menunggu `http://localhost:3100/api/health`, serta mengatur `reuseExistingServer: !process.env.CI`.

---

## 3. Hasil Vitest

### 3.1 Keluaran Asli Unit Test (`npm run test:unit`)

```text
> jagamedis@0.3.5 test:unit
> vitest run --project unit

 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ |unit| lib/otorisasi.test.ts (14 tests) 3ms
 ✓ |unit| lib/auth/rateLimit.test.ts (9 tests) 5ms
 ✓ |unit| lib/validations/clinical.test.ts (8 tests) 4ms
 ✓ |unit| lib/validations/item.test.ts (7 tests) 3ms
 ✓ |unit| app/dasbor/actions.test.ts (6 tests) 4ms

 Test Files  5 passed (5)
      Tests  44 passed (44)
   Start at  16:25:45
   Duration  499ms (environment 89%, import 8%, transform 2%, tests 1%, worker 1%)
```

*(Ringkasan: **44 lulus, 0 gagal** — mencakup seluruh **8 kasus nilai batas `PemeriksaanKlinisSchema`** pada `lib/validations/clinical.test.ts` dan **9 kasus `checkRateLimit`/`resetRateLimit`/`normalizeRole`** pada `lib/auth/rateLimit.test.ts` sesuai Tugas Pendahuluan.)*

### 3.2 Bukti Uji Merah 1 (Unit Test — Manipulasi Sumber `pemilikId` pada Server Action)

Pada `app/dasbor/actions.ts`, panggilan `buatItemMilik(pengguna, parsed.data)` diubah sementara menjadi `buatItemMilik({ ...pengguna, id: String(formData.get("pemilikId")) }, parsed.data)`. Saat `npm run test:unit` dijalankan, pengujian langsung gagal dan menangkap celah *mass-assignment* kepemilikan:

```text
 FAIL  |unit| app/dasbor/actions.test.ts > app/dasbor/actions.ts — Server Actions buatItem & hapusItem (Unit Test) > buatItem selalu mengambil pemilik dari sesi walaupun formData mengirim pemilikId lain
AssertionError: expected "vi.fn()" to be called with arguments: [ Array(2) ]

Received:

  1st vi.fn() call:

@@ -1,10 +1,10 @@
  [
    {
      "email": "pengguna1@uji.local",
      "hisRole": "pasien",
-     "id": "usr-pengguna-1",
+     "id": "usr-penyerang-999",
      "name": "Pengguna Satu",
      "peran": "PENGGUNA",
    },
    {
      "alamat": "Jl. Merdeka Barat No. 45",

Number of calls: 1

 ❯ app/dasbor/actions.test.ts:89:31

 Test Files  1 failed | 2 passed (3)
      Tests  1 failed | 26 passed (27)
```

Setelah kode dikembalikan ke `buatItemMilik(pengguna, parsed.data)`, seluruh unit test kembali hijau (`44/44` lulus, `0` gagal).

### 3.3 Keluaran Asli Integration Test DAL (`npm run test:integrasi`)

```text
> jagamedis@0.3.5 test:integrasi
> vitest run --project integrasi

 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ |integrasi| tests/integrasi/dal-item.test.ts (4 tests) 818ms
   ✓ Integrasi DAL lib/layanan/item.ts pada produk_uji (PostgreSQL) (4)
     ✓ daftarItemMilik hanya mengembalikan item milik pemanggil untuk PENGGUNA dan semua item untuk ADMIN 306ms
     ✓ ambilItemMilik mengembalikan null saat mengambil item milik pengguna lain (Anti-IDOR) 170ms
     ✓ hapusItemMilik tidak menghapus item milik orang lain dan hanya menghapus item milik sendiri 174ms
     ✓ buatItemMilik menolak pengguna tanpa izin item:buat dan mengisi nilai bawaan dengan benar 167ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  16:23:44
   Duration  1.13s (tests 77%, import 21%, transform 1%)
```

*(Ringkasan: **4 lulus, 0 gagal** pada basis data uji PostgreSQL `produk_uji`.)*

### 3.4 Bukti Uji Merah 2 (Integration Test — Penghapusan Filter `cakupanItem(p)` pada `ambilItemMilik`)

Pada `lib/layanan/item.ts`, klausa `...cakupanItem(p)` dihapus sementara dari `ambilItemMilik`. Saat `npm run test:integrasi` dijalankan terhadap `produk_uji`, pengujian langsung gagal dan mendeteksi kebocoran objek milik `pengguna2` (IDOR):

```text
 FAIL  |integrasi| tests/integrasi/dal-item.test.ts > Integrasi DAL lib/layanan/item.ts pada produk_uji (PostgreSQL) > ambilItemMilik mengembalikan null saat mengambil item milik pengguna lain (Anti-IDOR)
AssertionError: expected { id: 'FAS-UJI-202', …(9) } to be null

- Expected:
null

+ Received:
{
  "alamat": "Jl. Pengujian Integrasi No. 12",
  "createdAt": 2026-12-22T09:23:22.799Z,
  "id": "FAS-UJI-202",
  "kodeFaskes": "FK-UJI-202",
  "kontak": "0274-550100",
  "kota": "Yogyakarta",
  "nama": "Klinik Rahasia Pengguna Dua",
  "pemilikId": "WfCSqFNeCSD82mU03y2DGDOR5TKDUB4y",
  "status": "ACTIVE",
  "tipe": "KLINIK_PRATAMA",
}

 ❯ tests/integrasi/dal-item.test.ts:74:28

 Test Files  1 failed (1)
      Tests  1 failed | 3 passed (4)
```

Setelah klausa `...cakupanItem(p)` dikembalikan, `npm run test:integrasi` kembali lulus **4/4** (`0` gagal).

---

## 4. Hasil Playwright

### 4.1 Keluaran Asli Eksekusi E2E (`npm run e2e` / `CI=1 npx playwright test`)

Perintah `npm run e2e` menjalankan `npm run db:uji` (penjaga `cek-db-uji.ts` + `prisma migrate reset --force` + `prisma/seed-uji.ts` pada `produk_uji`) diikuti `playwright test`:

```text
Running 10 tests using 1 worker

  ✓   1 [setup] › e2e/auth.setup.ts:26:3 › autentikasi awal untuk pengguna1 (628ms)
  ✓   2 [setup] › e2e/auth.setup.ts:26:3 › autentikasi awal untuk pengguna2 (320ms)
  ✓   3 [setup] › e2e/auth.setup.ts:26:3 › autentikasi awal untuk admin (314ms)
  ✓   4 [chromium] › e2e/akses.spec.ts › GET /admin/faskes tanpa login dialihkan ke /login (106ms)
  ✓   5 [chromium] › e2e/akses.spec.ts › POST /api/v1/faskes tanpa login mengembalikan 401 dan tidak menambah baris di basis data (54ms)
  ✓   6 [chromium] › e2e/akses.spec.ts › GET /api/v1/pengguna sebagai pengguna1 mengembalikan 403 dan tidak memuat email (7ms)
  ✓   7 [chromium] › e2e/akses.spec.ts › GET /api/v1/items/FAS-9002 sebagai pengguna1 mengembalikan 404 dan tidak memuat judul item pengguna2 (7ms)
  ✓   8 [chromium] › e2e/akses.spec.ts › PATCH /api/v1/faskes/FAS-9001/quarantine sebagai pengguna1 mengembalikan 403 (BFLA Kill-Switch Admin) (9ms)
  ✓   9 [chromium] › e2e/akses.spec.ts › GET /api/v1/pengguna sebagai admin mengembalikan 200 beserta daftar pengguna (kontrol positif) (6ms)
  ✓  10 [chromium] › e2e/item.spec.ts › admin menambah faskes lewat formulir /admin/faskes lalu tampil di tabel dan katalog /pasien/faskes (411ms)

  10 passed (8.8s)
```

### 4.2 Tabel Skenario Akses Tidak Sah & Alur E2E: Status Diharapkan vs Aktual

| No | Permintaan / Skenario | Akun | Status Diharapkan | Status Aktual | Hasil |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | Login `/login` + simpan `storageState` | `pengguna1`, `pengguna2`, `admin` | Redirect ke `/pasien` & `/admin`, file `.json` tersimpan di `playwright/.auth/` (tidak terlacak Git) | 3/3 setup lulus (`628ms`, `320ms`, `314ms`); `git ls-files playwright/.auth` kosong | **LULUS** |
| 2 | Tambah faskes di `/admin/faskes` lalu cek tabel & katalog `/pasien/faskes` | `admin` lalu `pengguna1` | Status berhasil tampil, baris `"Klinik Pratama E2E Modul 12"` muncul di tabel `/admin/faskes` dan katalog `/pasien/faskes` | Tampil di kedua halaman dalam `411ms` | **LULUS** |
| 3 | `GET /admin/faskes` (Unauthenticated) | Tanpa login | Dialihkan ke `/login` (`307` → `/login`) dan tombol `Masuk ke Sistem` terlihat | Redirect ke `/login?from=%2Fadmin%2Ffaskes` (`106ms`) | **LULUS** |
| 4 | `POST /api/v1/faskes` (Unauthenticated) | Tanpa login | HTTP `401` dan jumlah baris `faskes` di `produk_uji` tetap sama (`0` baris berkode `FK-ANON-BLOCKED-401`) | Status `401`, jumlah baris DB tidak berubah (`54ms`) | **LULUS** |
| 5 | `GET /api/v1/pengguna` (BFLA — Wrong Role) | `pengguna1` | HTTP `403` dan respons tidak memuat email (`@uji.local`) | Status `403`, tidak memuat email (`7ms`) | **LULUS** |
| 6 | `GET /api/v1/items/FAS-9002` (BOLA/IDOR Anti-Enumerasi) | `pengguna1` | HTTP `404` dan respons tidak memuat `"Klinik Rahasia Pengguna Dua"` maupun `"FK-9002"` | Status `404`, isi item `pengguna2` tidak bocor (`7ms`) | **LULUS** |
| 7 | `PATCH /api/v1/faskes/FAS-9001/quarantine` (BFLA Kill-Switch Admin — TP Bagian 3) | `pengguna1` | HTTP `403 Forbidden` | Status `403` (`9ms`) | **LULUS** |
| 8 | `GET /api/v1/pengguna` (Kontrol Positif) | `admin` | HTTP `200` dan mengembalikan 3 email uji (`admin@uji.local`, `pengguna1@uji.local`, `pengguna2@uji.local`) | Status `200`, daftar email persis sesuai (`6ms`) | **LULUS** |

### 4.3 Tangkapan Layar Laporan HTML Playwright (Ditambahkan Mahasiswa)

> *[Tambahkan tangkapan layar berikut secara manual setelah menjalankan `npx playwright show-report` dan membuka laporan cakupan HTML `coverage/index.html`:]*
> 1. **Tangkapan Layar 1 — Laporan HTML Playwright (`npx playwright show-report`)**: `<!-- ![Playwright HTML Report](./modul12-playwright-report.png) -->`
> 2. **Tangkapan Layar 2 — Laporan Cakupan HTML Vitest (`coverage/index.html`)**: `<!-- ![Vitest Coverage HTML](./modul12-coverage-html.png) -->`
> 3. **Tangkapan Layar 3 — Terminal Eksekusi `CI=1 npm run uji:semua`**: `<!-- ![Uji Semua Terminal](./modul12-uji-semua.png) -->`

---

## 5. Cakupan Kode dan Audit Dependensi

### 5.1 Hasil Cakupan Kode (`npm run test:cakupan`)

Ambang batas dikonfigurasi pada `vitest.config.mts`: **`lines: 70`**, **`branches: 60`**, dengan reporter `text` dan `html`.

```text
 % Coverage report from v8
-----------------|---------|----------|---------|---------|-------------------
File             | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-----------------|---------|----------|---------|---------|-------------------
All files        |   93.54 |    86.76 |   93.33 |   95.45 |
 app/dasbor      |     100 |     90.9 |     100 |     100 |
  actions.ts     |     100 |     90.9 |     100 |     100 | 37,46,57
 lib             |     100 |      100 |     100 |     100 |
  otorisasi.ts   |     100 |      100 |     100 |     100 |
 lib/auth        |   81.25 |     64.7 |   83.33 |    86.2 |
  rateLimit.ts   |   81.25 |     64.7 |   83.33 |    86.2 | 66-69
 lib/layanan     |     100 |      100 |     100 |     100 |
  item.ts        |     100 |      100 |     100 |     100 |
 lib/validations |     100 |      100 |     100 |     100 |
  clinical.ts    |     100 |      100 |     100 |     100 |
  item.ts        |     100 |      100 |     100 |     100 |
-----------------|---------|----------|---------|---------|-------------------
```

**Analisis baris dan cabang yang belum tercakup**:
- **`app/dasbor/actions.ts` (baris 37, 46, 57)**:
  - Baris `37` (`if (rawTipe !== null && rawTipe !== "")`): cabang `false` ketika `tipe` tidak dikirim pada `FormData` (perilaku nilai default `KLINIK_PRATAMA` sendiri sudah diuji pada `lib/validations/item.test.ts`).
  - Baris `46` (`if (key === ...)` dan `??=`): cabang `else` untuk path error di luar 5 field serta cabang saat satu field memiliki lebih dari satu issue sekaligus.
  - Baris `57` (`parsed.error.issues[0]?.message ?? "Data item tidak valid."`): fallback defensif bila array `issues` kosong.
- **`lib/auth/rateLimit.ts` (baris 66–69)**:
  - Blok pembersihan otomatis memori (`if (store.size > 500)`) yang hanya aktif ketika peta in-memory menampung lebih dari 500 kunci unik secara bersamaan untuk mencegah *memory leak* pada beban tinggi.

### 5.2 Audit Dependensi Produksi (`npm audit --omit=dev --audit-level=high`)

- **Temuan Awal (`EXIT_CODE=1`)**: `npm audit --omit=dev --audit-level=high` melaporkan **2 kerentanan tingkat `high`** pada dependensi transitif **`mysql2 <=3.24.6`** (`GHSA-f763-mv98-7rv9` — SQL injection pada mode server MySQL `NO_BACKSLASH_ESCAPES`) yang ditarik oleh `better-auth@1.7.30` dan `prisma@7.10.1`. Perintah `npm audit fix --force` **tidak digunakan** karena menyarankan penurunan versi mayor berisiko ke `prisma@6.19.3`.
- **Tindak Lanjut & Mitigasi**:
  1. Menambahkan pin non-breaking `"mysql2": "^3.27.0"` (masih versi mayor `3.x`) pada blok `overrides` di `package.json`, lalu menyinkronkan `package-lock.json` dengan `npm install`.
  2. Secara arsitektural, JagaMedis hanya menggunakan driver PostgreSQL (`pg` + `@prisma/adapter-pg`), sehingga jalur eksekusi MySQL tidak pernah aktif di runtime (*defense-in-depth*), sebagaimana didokumentasikan pada `docs/keamanan.md`.
- **Hasil Akhir Terverifikasi (`docs/bukti/audit-modul-12.txt`)**:

```text
found 0 vulnerabilities

EXIT_CODE=0
```

### 5.3 Konfigurasi Dependabot (`.github/dependabot.yml`)

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

---

## 6. Kendala dan Penyelesaian

1. **PostgreSQL 17 Lokal Belum Berjalan (`Connection refused` di port `5432`)**:
   - *Penyebab*: Service EnterpriseDB `/Library/LaunchDaemons/postgresql-17.plist` belum ter-bootstrap di `launchd` (`KeepAlive = false`).
   - *Penyelesaian*: Dinyalakan lewat `sudo launchctl bootstrap system /Library/LaunchDaemons/postgresql-17.plist`, diverifikasi aktif dengan `pg_isready -h localhost -p 5432`, lalu dibuat database terpisah `produk_uji`.
2. **Konflik Binary `dotenv` antara `dotenv@18.0.10` dan `dotenv-cli@11.1.0`**:
   - *Penyebab*: Pemasangan `dotenv` versi `18.0.10` menimpa symlink `node_modules/.bin/dotenv` milik `dotenv-cli`, sehingga flag `dotenv -e .env.test --` gagal dikenali.
   - *Penyelesaian*: Skrip `db:test` dan `db:uji` pada `package.json` diubah memanggil `dotenv-cli -e .env.test --` secara eksplisit agar tidak ambigu.
3. **Penolakan `prisma migrate reset --force` oleh Prisma saat Dipanggil Agen AI**:
   - *Penyebab*: Prisma 7 mendeteksi lingkungan agen AI (`Prisma Migrate detected that it was invoked by Antigravity`) dan menolak perintah reset destruktif.
   - *Penyelesaian*: Sesuai aturan praktikum, agen berhenti dan tidak mengakali proteksi tersebut; perintah `npm run db:uji` dan `CI=1 npm run uji:semua` dijalankan langsung oleh mahasiswa di terminal lokal.
4. **Ketidakcocokan Skema `Patient` dan Idempotensi pada `prisma/seed-uji.ts`**:
   - *Penyebab*: Versi awal `prisma/seed-uji.ts` memakai `dateOfBirth` dan melewatkan field wajib `mrn` serta `emergencyContactRelation`; selain itu, menjalankan `seed-uji.ts` setelah uji integrasi memicu `Unique constraint failed on users_username_key` karena ID acak dari `buatAkunUji`.
   - *Penyelesaian*: Field `Patient` diselaraskan dengan `prisma/schema.prisma` (`birthDate`, `mrn`, `emergencyContactRelation`), ditambahkan pembersihan berurutan FK pada basis data `_uji` di awal `seed-uji.ts`, serta `prisma.$disconnect()` sebelum `process.exit(0)`.
5. **Ambiguitas Locator `getByRole("status").first()` pada `e2e/item.spec.ts`**:
   - *Penyebab*: Indikator koneksi offline/online pada bilah atas aplikasi juga memakai `role="status"` (`"Terhubung ke Server PusatSimulasi Putus"`), sehingga `.first()` menangkap elemen bilah atas alih-alih banner sukses pendaftaran faskes.
   - *Penyelesaian*: Locator dipersempit secara semantik menjadi `page.getByRole("status").filter({ hasText: namaFaskesBaru }).first()`.
6. **Peringatan ESLint pada Berkas Hasil Cakupan (`coverage/*.js`)**:
   - *Penyebab*: Setelah `npm run test:cakupan` membentuk direktori `coverage/`, `npm run lint` memindai `coverage/init.js` dan `coverage/theme.js` (2 peringatan).
   - *Penyelesaian*: Menambahkan `coverage/**`, `playwright-report/**`, `test-results/**`, dan `playwright/.auth/**` ke `globalIgnores` pada `eslint.config.mjs`.
7. **Temuan `npm audit` pada `mysql2 <=3.24.6` (`GHSA-f763-mv98-7rv9`)**:
   - *Penyebab*: Dependensi transitif dari `better-auth@1.7.30` dan `prisma@7.10.1`; `npm audit fix --force` menyarankan downgrade breaking ke `prisma@6.19.3`.
   - *Penyelesaian*: Pinning non-breaking `"mysql2": "^3.27.0"` pada `overrides` di `package.json`, diikuti `npm install` dan re-audit hingga `0 vulnerabilities` (`EXIT_CODE=0`).

---

## 7. Catatan Pemanfaatan AI

- **Alat yang Digunakan**: Google Antigravity CLI (model Gemini) pada workspace lokal macOS.
- **Perintah Utama yang Dijalankan**:
  - `npm run test:unit`, `npm run test:integrasi`, `npm run test:cakupan`
  - `npm run db:test`, `npm run db:uji` & `CI=1 npm run uji:semua` (dijalankan langsung oleh mahasiswa)
  - `CI=1 npx playwright test`
  - `npm run lint`, `npx tsc --noEmit`, `npm audit --omit=dev --audit-level=high`
- **Bagian yang Dibantu/Dibuat AI**:
  - Konfigurasi `vitest.config.mts`, `vitest.legacy.config.mts`, `playwright.config.ts`, `scripts/cek-db-uji.ts`, `.env.test.example`, `.github/dependabot.yml`, `eslint.config.mjs`, dan `.gitignore`.
  - Pemisahan skema ketat `lib/validations/item.ts` (`z.strictObject`), ekstraksi `ambilItemMilik` ke `lib/layanan/item.ts`, serta penyusunan suite unit (`lib/validations/item.test.ts`, `lib/validations/clinical.test.ts`, `lib/auth/rateLimit.test.ts`, `lib/otorisasi.test.ts`, `app/dasbor/actions.test.ts`), integrasi (`tests/setup-integrasi.ts`, `tests/fixture.ts`, `tests/integrasi/dal-item.test.ts`), dan E2E (`prisma/seed-uji.ts`, `e2e/auth.setup.ts`, `e2e/item.spec.ts`, `e2e/akses.spec.ts`).
  - Penyelarasan kode uji dan laporan terhadap Tugas Pendahuluan Modul 12 (8 kasus batas `PemeriksaanKlinisSchema`, unit test `rateLimit.ts`, dan skenario E2E BFLA Kill-Switch Admin).
  - Pelaksanaan Uji Merah 1 & Uji Merah 2, penyusunan dokumen ini, dan pembaruan catatan audit dependensi pada `docs/keamanan.md`.
- **Cara Verifikasi**:
  - Seluruh uji buatan AI diverifikasi dengan **merusak kontrol secara sengaja** (**Uji Merah 1** pada `app/dasbor/actions.ts` dan **Uji Merah 2** pada `lib/layanan/item.ts`) untuk membuktikan pengujian benar-benar gagal saat proteksi dilepas, lalu dikembalikan dan diverifikasi lewat `git diff`.
  - Seluruh angka tes (`44` unit + `4` integrasi = `48` Vitest, `10` Playwright E2E), persentase cakupan (`95.45%` Lines / `86.76%` Branches), hasil `npm audit` (`0 vulnerabilities`, `EXIT_CODE=0`), dan diff Uji Merah 1 & 2 diambil langsung dari keluaran terminal nyata serta diverifikasi ulang dengan `npm run lint` (`0` error/warning), `npx tsc --noEmit` (`0` error), `npm run test:cakupan`, dan `CI=1 npx playwright test`.
  - Kebersihan rahasia diverifikasi dengan `git ls-files playwright/.auth .env.test` (kosong).
