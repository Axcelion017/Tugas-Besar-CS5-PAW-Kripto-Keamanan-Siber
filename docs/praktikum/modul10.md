# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

- **Nama/NIM**   : Michael Alexander Newton (105224017)
- **Repositori** : https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber
- **Branch**     : `praktikum/modul-10`
- **Pustaka**    : `better-auth@1.7.30` (`^1.7.30` pada `package.json`), Next.js `16.4.6` (Cache Components), Prisma ORM `7.10.1` (`@prisma/adapter-pg`), PostgreSQL `17.6`, Zod `4.6.7`, Vitest `5.1.2`

---

## 1. Rancangan Autentikasi

### 1.1 Metode Masuk, Strategi Sesi, Masa Berlaku, & Atribut Cookie
- **Metode masuk**: Email dan kata sandi (`emailAndPassword: { enabled: true }`) yang dikonfigurasi pada [`lib/auth.ts`](../../lib/auth.ts) dan dilayani oleh catch-all Route Handler [`app/api/auth/[...all]/route.ts`](../../app/api/auth/%5B...all%5D/route.ts) (`toNextJsHandler(auth)`) serta Server Actions [`app/(auth)/actions.ts`](../../app/(auth)/actions.ts) (`daftar`, `masuk`, `keluar`) dengan plugin `nextCookies()` ditempatkan sebagai elemen terakhir di array `plugins`.
- **Strategi sesi**: *Database-backed session* pada PostgreSQL via `prismaAdapter(prisma, { provider: "postgresql" })`. Untuk menjaga koeksistensi 100% tanpa konflik dengan sistem autentikasi 4-peran klinis HIS JagaMedis (`users`, `sessions`), Better Auth dipetakan melalui `modelName` ke 4 model khusus pada [`prisma/schema.prisma`](../../prisma/schema.prisma): `AuthUser` (`authUser`), `AuthSession` (`authSession`), `AuthAccount` (`authAccount`), dan `AuthVerification` (`authVerification`) lewat migrasi [`20261211084401_auth_dan_pemilik`](../../prisma/migrations/20261211084401_auth_dan_pemilik/migration.sql).
- **Masa berlaku sesi**: **7 hari** (`Max-Age=604800` detik, default Better Auth).
- **Atribut cookie sesi**: Nama `better-auth.session_token` (bertanda tangan HMAC menggunakan `BETTER_AUTH_SECRET` acak 44 karakter hasil `openssl rand -base64 32` di `.env` yang diabaikan Git), dengan atribut `Max-Age=604800; Path=/; HttpOnly; SameSite=Lax` (ditambah `Secure` otomatis pada HTTPS produksi).
- **Pencegahan enumerasi akun**: Server Action `masuk` selalu mengembalikan pesan netral `"Email atau kata sandi salah."` baik saat validasi Zod gagal maupun saat `isAPIError(error)` dilempar oleh Better Auth.

### 1.2 Algoritma Hash Kata Sandi & Batas Panjang
- **Algoritma hash**: `scrypt` bawaan `better-auth@1.7.30` (dengan salt acak per kredensial, tersimpan pada kolom `authAccount.password`).
- **Batas panjang kata sandi**: `minPasswordLength: 8` dan `maxPasswordLength: 128` ditegakkan ganda pada konfigurasi Better Auth (`lib/auth.ts`) serta skema Zod `SkemaDaftar` (`app/(auth)/actions.ts`) dan atribut formulir HTML.

### 1.3 Cara Pembuatan Akun `ADMIN` & Alasan `role` Tidak Dapat Diisi dari Input
- **Pembuatan akun `ADMIN`**: Akun baru selalu dibuat sebagai `"PENGGUNA"`. Promosi ke `"ADMIN"` hanya dapat dilakukan melalui saluran out-of-band berbasis CLI oleh operator yang memiliki akses langsung ke basis data melalui skrip [`prisma/jadikan-admin.ts`](../../prisma/jadikan-admin.ts) (`npx tsx prisma/jadikan-admin.ts admin@contoh.test`) yang memakai `PrismaPg` dan `PrismaClient`.
- **Proteksi `input: false` pada kolom `role`**: Pada `lib/auth.ts`, `user.additionalFields.role` dikonfigurasi dengan `type: ["PENGGUNA", "ADMIN"]`, `defaultValue: "PENGGUNA"`, `required: false`, dan **`input: false`**. Di sisi Server Action, `SkemaDaftar` hanya menerima `{ name, email, password }` sehingga Zod otomatis membuang kunci ekstra seperti `role`. Kombinasi ini menutup celah *Mass Assignment / Privilege Escalation* (OWASP API3:2023) baik lewat formulir Server Action maupun lewat pemanggilan langsung ke `POST /api/auth/sign-up/email`.

---

## 2. Matriks Akses

### 2.1 Tabel Izin `resource:aksi` (Tamu, `PENGGUNA`, dan `ADMIN`)
Matriks izin *deny-by-default* didefinisikan terpusat tanpa dependensi server di [`lib/otorisasi.ts`](../../lib/otorisasi.ts) dan disalin pula ke [`docs/KKS/security/keamanan.md`](../KKS/security/keamanan.md):

| Resource : Aksi (`IZIN`) | Endpoint / Pintu Masuk | Tamu (Tanpa Sesi) | `PENGGUNA` | `ADMIN` |
| :--- | :--- | :---: | :---: | :---: |
| **`item:buat`** | `buatItem` (`app/dasbor/actions.ts`) | Ditolak (`401` / error sesi) | Diizinkan (`pemilikId = p.id`) | Diizinkan (`pemilikId = p.id`) |
| **`item:baca` / `item:ubah` / `item:hapus` (milik sendiri)** | `GET/PATCH/DELETE /api/v1/items/[id]`, `hapusItem`, `/dasbor` | Ditolak (`401` / redirect `/masuk`) | Diizinkan (hanya `pemilikId = p.id`) | Diizinkan (semua item) |
| **`item:kelola-semua`** | `cakupanItem(p)` (`daftarItemMilik`, `hapusItemMilik`, `/api/v1/items/[id]`) | Ditolak (`401`) | Ditolak (`404` pada item milik orang lain) | Diizinkan (`where: {}`) |
| **`pengguna:lihat`** | `GET /api/v1/pengguna` | Ditolak (`401`) | Ditolak (`403`) | Diizinkan (`200`, DTO minimal) |
| **`pengguna:ubah-peran`** | CLI [`prisma/jadikan-admin.ts`](../../prisma/jadikan-admin.ts) & matriks `IZIN` | Ditolak (`401`) | Ditolak (`403`) | Diizinkan |

### 2.2 Aturan Kepemilikan Objek & Kode Status Penolakan
- **Aturan kepemilikan (`pemilikId`)**: Entitas katalog `Faskes` (padanan generik `Item` dari Modul 8–9) memiliki kolom opsional `pemilikId String? @map("pemilik_id")` berindeks (`@@index([pemilikId])`) yang merujuk ke `AuthUser.id` (`onDelete: Cascade`). Saat item dibuat melalui `buatItemMilik(p, data)` di [`lib/layanan/item.ts`](../../lib/layanan/item.ts), nilai `pemilikId` **selalu diisi dari `p.id` milik sesi aktif** dan tidak pernah diterima dari input klien.
- **Filter cakupan atomik (`cakupanItem(p)`)**:
  - Jika `boleh(p, "item:kelola-semua")` bernilai `true` (`ADMIN`), `cakupanItem(p)` mengembalikan `{}`.
  - Selain itu (`PENGGUNA`), `cakupanItem(p)` mengembalikan `{ pemilikId: p.id }`.
  - Seluruh operasi baca (`findMany`/`findFirst`), ubah (`updateMany`), dan hapus (`deleteMany` di `hapusItemMilik`) menyertakan `...cakupanItem(p)` langsung di klausa `WHERE` SQL.
- **Kode status penolakan (RFC 9457 `application/problem+json; charset=utf-8`)**:
  - **`401 Unauthorized`**: Pengguna belum terautentikasi (`ambilSesi() === null`).
  - **`400 Bad Request`**: Parameter jalur `id` tidak valid (gagal validasi `validatePathId`).
  - **`403 Forbidden`**: Pengguna sudah terautentikasi, tetapi perannya tidak memiliki izin fungsi (BFLA), mis. `PENGGUNA` mengakses `GET /api/v1/pengguna`.
  - **`404 Not Found`**: Objek tidak ada **atau** berada di luar cakupan kepemilikan pengguna (anti-IDOR / anti-enumerasi objek), mis. `PENGGUNA B` mengakses atau menghapus item milik `PENGGUNA A`.

---

## 3. Penegakan di Server

### 3.1 Daftar Pintu Masuk & Lapisan Pemeriksaan

| Pintu Masuk | Jenis | Pemeriksaan Sesi | Pemeriksaan Izin (`boleh`) | Pemeriksaan Kepemilikan (`cakupanItem`) |
| :--- | :--- | :--- | :--- | :--- |
| [`app/(auth)/masuk/page.tsx`](../../app/(auth)/masuk/page.tsx) & [`app/(auth)/daftar/page.tsx`](../../app/(auth)/daftar/page.tsx) | Halaman Publik | Publik (tidak masuk matcher `proxy.ts`) | — | — |
| [`app/(auth)/actions.ts`](../../app/(auth)/actions.ts) (`daftar`, `masuk`, `keluar`) | Server Action | `auth.api.signUpEmail` / `signInEmail` / `signOut` | Zod membuang kunci ekstra (`role`); `input: false` | — |
| [`app/dasbor/page.tsx`](../../app/dasbor/page.tsx) | Server Component (`<Suspense>`) | `sesiWajib()` → `redirect("/masuk")` | `boleh(pengguna, "item:buat")` & `boleh(pengguna, "item:kelola-semua")` | `daftarItemMilik(pengguna)` menyaring `where: cakupanItem(p)` |
| [`app/dasbor/actions.ts`](../../app/dasbor/actions.ts) (`buatItem`) | Server Action | `ambilSesi()` → error jika null | `boleh(pengguna, "item:buat")` | `buatItemMilik` memaksa `pemilikId: p.id` dari sesi |
| [`app/dasbor/actions.ts`](../../app/dasbor/actions.ts) (`hapusItem`) | Server Action | `ambilSesi()` → error jika null | Dibatasi cakupan `cakupanItem(p)` | `hapusItemMilik` memakai `deleteMany({ where: { id, ...cakupanItem(p) } })` |
| [`app/api/v1/items/[id]/route.ts`](../../app/api/v1/items/%5Bid%5D/route.ts) (`GET`, `PATCH`, `DELETE`) | Route Handler | `ambilSesi()` → `401` RFC 9457 | Validasi `id` (`400`) + `cakupanItem(p)` | `findFirst`/`updateMany`/`hapusItemMilik` dengan `...cakupanItem(p)` → `404` bila di luar cakupan, `204` saat hapus sukses |
| [`app/api/v1/pengguna/route.ts`](../../app/api/v1/pengguna/route.ts) (`GET`) | Route Handler | `ambilSesi()` → `401` RFC 9457 | `boleh(pengguna, "pengguna:lihat")` → `403` RFC 9457 | Hanya `ADMIN`; keluaran DTO minimal `{ id, name, email, role }` |

### 3.2 Peran Optimistik `proxy.ts` & Hasil Uji Cookie Palsu
- [`proxy.ts`](../../proxy.ts) bertindak sebagai **gerbang optimistik di tepi jaringan** (*network boundary*), bukan penentu otorisasi akhir. Pada rute Better Auth (`/dasbor/:path*`, `/admin/pengguna/:path*`), `proxy.ts` hanya memeriksa keberadaan cookie melalui `getSessionCookie(request)` dari `better-auth/cookies` (tanpa query database) dan mengalihkan tamu ke `/masuk?from=<path>` dengan status `307 Temporary Redirect`. Rute `/masuk`, `/daftar`, dan `/api/auth` sengaja tidak dimasukkan ke matcher agar bebas *redirect loop*.
- **Verifikasi tanpa cookie (`GET /dasbor`)**:
  ```http
  HTTP/1.1 307 Temporary Redirect
  location: /masuk?from=%2Fdasbor
  ```
- **Verifikasi dengan cookie palsu (`Cookie: better-auth.session_token=token-palsu-tidak-valid`)**:
  1. Permintaan lolos dari `proxy.ts` karena nama cookie `better-auth.session_token` ada.
  2. Ketika `KontenDasbor` di dalam `<Suspense>` memanggil `sesiWajib()` pada [`lib/dal.ts`](../../lib/dal.ts), `auth.api.getSession({ headers: await headers() })` memverifikasi tanda tangan dan basis data `authSession`, mengembalikan `null`, lalu `sesiWajib()` langsung memicu `redirect("/masuk")` (`NEXT_REDIRECT` ke `/masuk` pada stream RSC tanpa merender satu pun data item). Ini membuktikan keamanan tidak bergantung pada `proxy.ts`.

---

## 4. Bukti Uji Akses Tidak Sah

### 4.1 Tabel Skenario Pengujian Otomatis (`tests/api/akses-item.test.ts` & `tests/aksi/hapus-item.test.ts`)

| No | Berkas Uji | Peran / Sesi | Permintaan / Aksi | Status / Hasil Diharapkan | Status / Hasil Aktual | Hasil |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: |
| 1 | `tests/api/akses-item.test.ts` | Tamu (`null`) | `DELETE /api/v1/items/FAS-MOD10-A1` | `401` (`problem+json`), sisa 1 baris | `401`, sisa 1 baris | LULUS |
| 2 | `tests/api/akses-item.test.ts` | `PENGGUNA` (`B`) | `DELETE /api/v1/items/FAS-MOD10-A1` (milik `A`, IDOR) | `404` (`problem+json`), sisa 1 baris | `404`, sisa 1 baris | LULUS |
| 3 | `tests/api/akses-item.test.ts` | `PENGGUNA` (`A`) | `DELETE /api/v1/items/FAS-MOD10-A1` (milik sendiri) | `204`, sisa 0 baris | `204`, sisa 0 baris | LULUS |
| 4 | `tests/api/akses-item.test.ts` | `ADMIN` | `DELETE /api/v1/items/FAS-MOD10-A1` (milik `A`) | `204`, sisa 0 baris | `204`, sisa 0 baris | LULUS |
| 5 | `tests/api/akses-item.test.ts` | Tamu (`null`) | `GET /api/v1/pengguna` | `401` (`problem+json`) | `401` | LULUS |
| 6 | `tests/api/akses-item.test.ts` | `PENGGUNA` (`A`) | `GET /api/v1/pengguna` | `403` (`problem+json`) | `403` | LULUS |
| 7 | `tests/api/akses-item.test.ts` | `ADMIN` | `GET /api/v1/pengguna` | `200`, DTO `{ id, name, email, role }` | `200`, 4 kunci tepat | LULUS |
| 8 | `tests/aksi/hapus-item.test.ts` | Tamu (`null`) | `hapusItem({}, formData(FAS-MOD10-A1))` | Mengembalikan `error`, sisa 1 baris | Gagal (`error`), sisa 1 baris | LULUS |
| 9 | `tests/aksi/hapus-item.test.ts` | `PENGGUNA` (`B`) | `hapusItem({}, formData(FAS-MOD10-A1))` (IDOR) | Mengembalikan `error`, sisa 1 baris | Gagal (`error`), sisa 1 baris | LULUS |
| 10 | `tests/aksi/hapus-item.test.ts` | `PENGGUNA` (`A`) | `hapusItem({}, formData(FAS-MOD10-A1))` (pemilik) | Sukses, `revalidatePath("/dasbor")`, sisa 0 baris | Sukses, sisa 0 baris | LULUS |

### 4.2 Keluaran `npx vitest run` (10 Uji Modul 10 & 139 Uji Total Lulus)
Keluaran 10 pengujian khusus Modul 10 (`npx vitest run tests/api/akses-item.test.ts tests/aksi/hapus-item.test.ts`):

```text
 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ tests/api/akses-item.test.ts (7 tests) 131ms
 ✓ tests/aksi/hapus-item.test.ts (3 tests) 112ms

 Test Files  2 passed (2)
      Tests  10 passed (10)
   Duration  552ms
```

Keluaran suite penuh seluruh repositori (`npx vitest run`):

```text
 ✓ tests/aksi/hapus-item.test.ts (3 tests) 119ms
 ✓ tests/api/akses-item.test.ts (7 tests) 118ms
 ✓ tests/api/faskes-id.test.ts (8 tests) 10962ms
 ✓ tests/api/faskes.test.ts (9 tests) ...
 ✓ tests/v034-auth-hardening-ux.test.ts (4 tests) 761ms
 ✓ tests/api-v1-phase-b.test.ts (8 tests) 726ms
 ✓ tests/phase2-end-to-end.test.ts (4 tests) 191ms
 ✓ tests/v035-kyd-register-ui.test.ts (3 tests) 169ms
 ✓ tests/phase3-architecture-pwa.test.ts (4 tests) 127ms
 ✓ tests/transaction.test.ts (2 tests) 101ms
 ✓ tests/phase1-security-crypto.test.ts (7 tests) 85ms
 ✓ tests/phase4-ui-a11y-devops.test.ts (5 tests) 29ms
 ✓ tests/v035-rest-api-v1.test.ts (19 tests) 18ms
 ✓ tests/eksternal/cuaca.test.ts (4 tests) 14ms
 ✓ tests/access-control.test.ts (20 tests) 11ms
 ✓ tests/crypto.test.ts (11 tests) 11ms
 ✓ tests/validations.test.ts (19 tests) 6ms
 ✓ tests/api/cuaca.test.ts (2 tests) 5ms

 Test Files  18 passed (18)
      Tests  139 passed (139)
   Duration  26.79s
```

### 4.3 Keluaran Uji Regresi Saat Filter Kepemilikan (`cakupanItem`) Dilepas Sementara
Saat `cakupanItem` pada `lib/otorisasi.ts` diubah sementara menjadi `return {}`, kedua uji IDOR langsung gagal dan menangkap celah akses tidak sah:

```text
 ❯ tests/api/akses-item.test.ts (7 tests | 1 failed) 134ms
   ❯ Matriks Akses API v1 — /api/v1/items/[id] & /api/v1/pengguna (Modul 10) (7)
     ✓ DELETE /api/v1/items/[id] — tanpa sesi ditolak 401 Unauthorized 97ms
     × DELETE /api/v1/items/[id] — pengguna lain B (IDOR) ditolak 404 Not Found 11ms
     ✓ DELETE /api/v1/items/[id] — pemilik A diizinkan menghapus item miliknya (204) 10ms
     ✓ DELETE /api/v1/items/[id] — ADMIN diizinkan menghapus item siapa pun (204) 3ms
     ✓ GET /api/v1/pengguna — tanpa sesi ditolak 401 Unauthorized 3ms
     ✓ GET /api/v1/pengguna — PENGGUNA A ditolak 403 Forbidden 3ms
     ✓ GET /api/v1/pengguna — ADMIN diizinkan 200 OK dengan DTO minimal 6ms

 ❯ tests/aksi/hapus-item.test.ts (3 tests | 1 failed) 184ms
   ❯ Server Action hapusItem — Perlindungan Sesi & Anti-IDOR (Modul 10) (3)
     ✓ hapusItem — tanpa sesi ditolak dan baris DB tidak terhapus 168ms
     × hapusItem — pengguna lain B (IDOR) ditolak dan baris DB tidak terhapus 9ms
     ✓ hapusItem — pemilik A berhasil menghapus item miliknya dan memanggil revalidatePath 5ms

 FAIL  tests/aksi/hapus-item.test.ts > ... > hapusItem — pengguna lain B (IDOR) ditolak dan baris DB tidak terhapus
AssertionError: expected undefined to be truthy
- Expected: true
+ Received: undefined

 FAIL  tests/api/akses-item.test.ts > ... > DELETE /api/v1/items/[id] — pengguna lain B (IDOR) ditolak 404 Not Found
AssertionError: expected 204 to be 404 // Object.is equality
- Expected: 404
+ Received: 204

 Test Files  2 failed (2)
      Tests  2 failed | 8 passed (10)
```

### 4.4 Keluaran `curl -i` (`401`, `403`, `200`) & Uji Injeksi `role=ADMIN`
*(Seluruh nilai token cookie sesi telah disensor menjadi `<REDACTED_SESSION_TOKEN>`.)*

#### a. `GET /api/v1/pengguna` — Tanpa Cookie (`401 Unauthorized`)
```http
HTTP/1.1 401 Unauthorized
content-type: application/problem+json; charset=utf-8

{"type":"https://jagamedis.id/problems/unauthorized","title":"Unauthorized","status":401,"detail":"Autentikasi diperlukan untuk melihat daftar pengguna.","instance":"/api/v1/pengguna"}
```

#### b. `GET /api/v1/pengguna` — Cookie Sesi `PENGGUNA` (`a@contoh.test`, `403 Forbidden`)
```http
HTTP/1.1 403 Forbidden
content-type: application/problem+json; charset=utf-8

{"type":"https://jagamedis.id/problems/forbidden","title":"Forbidden","status":403,"detail":"Hanya ADMIN yang berhak melihat daftar pengguna.","instance":"/api/v1/pengguna"}
```

#### c. `GET /api/v1/pengguna` — Cookie Sesi `ADMIN` (`admin@contoh.test`, `200 OK`)
```http
HTTP/1.1 200 OK
cache-control: no-store
content-type: application/json

{"data":[{"id":"V9lJX8S4qCzAZ1NV4p2nDlyzOJSIszcl","name":"Pengguna A","email":"a@contoh.test","role":"PENGGUNA"},{"id":"zFW6Fh5myWpU5WvLoGHT3xbjHfE66QPr","name":"Pengguna B","email":"b@contoh.test","role":"PENGGUNA"},{"id":"Ash3bhiA35qcAnH7EGKdOn6rpqomtdHn","name":"Admin Contoh","email":"admin@contoh.test","role":"ADMIN"},{"id":"bYQgojngS6ZCKKBiNdpcKUejDlb7Ejb8","name":"Uji Injeksi Peran","email":"injeksi@contoh.test","role":"PENGGUNA"}]}
```

#### d. Uji Injeksi Peran `POST /api/auth/sign-up/email` dengan `"role": "ADMIN"`
Permintaan:
```bash
curl -i -X POST http://localhost:3000/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  -d '{"name":"Uji Injeksi Peran","email":"injeksi@contoh.test","password":"Rahasia123!","role":"ADMIN"}'
```
Respons (nilai `"role": "ADMIN"` diabaikan oleh `input: false` dan tersimpan sebagai `"PENGGUNA"`):
```http
HTTP/1.1 200 OK
content-type: application/json
set-cookie: better-auth.session_token=<REDACTED_SESSION_TOKEN>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax

{"token":"<REDACTED_SESSION_TOKEN>","user":{"name":"Uji Injeksi Peran","email":"injeksi@contoh.test","emailVerified":false,"image":null,"createdAt":"2026-12-11T08:59:52.540Z","updatedAt":"2026-12-11T08:59:52.540Z","role":"PENGGUNA","id":"bYQgojngS6ZCKKBiNdpcKUejDlb7Ejb8"}}
```

---

## 5. Keputusan Teknis

### 5.1 Pemilihan Better Auth 1.x Dibanding Auth.js v5
- **Stabilitas rilis & dukungan TypeScript-first**: `better-auth@1.7.30` sudah berstatus rilis stabil 1.x dengan integrasi resmi Next.js App Router (`nextCookies()`, `toNextJsHandler`, `getSessionCookie`) dan adapter Prisma 7 yang stabil, sedangkan Auth.js v5 masih berada pada cabang beta.
- **Keamanan bawaan untuk produk bersama**: Better Auth langsung menyediakan autentikasi email + kata sandi berbasis `scrypt` serta sesi database persisten (bukan sekadar JWT *stateless* yang sulit dicabut), dukungan `additionalFields` dengan `input: false`, dan koeksistensi model lewat `modelName` (`AuthUser`/`AuthSession`/`AuthAccount`/`AuthVerification`) sehingga tidak menimpa tabel klinis JagaMedis (`users`, `sessions`) maupun merusak 129 uji sebelumnya.
- **Konsekuensi jangka panjang bagi produk bersama**: Fondasi ini siap diperluas pada fase berikutnya (`v0.4` / `P-08b`) dengan plugin resmi Better Auth seperti MFA/TOTP & Email OTP tanpa perlu menulis ulang mekanisme manajemen sesi, namun tetap membutuhkan tahap konsolidasi tersendiri apabila kelak ingin melebur autentikasi 4-peran klinis lama ke satu sistem tunggal.

### 5.2 Pemilihan Status `404 Not Found` Dibanding `403 Forbidden` untuk Akses Objek Milik Pengguna Lain
- Pada `GET/PATCH/DELETE /api/v1/items/[id]` dan Server Action `hapusItem`, percobaan pengguna `B` mengakses atau menghapus item milik pengguna `A` mengembalikan **`404 Not Found`** (`"Item tidak ditemukan."`), bukan `403 Forbidden`.
- **Alasan keamanan**: Mengembalikan `403` membocorkan eksistensi ID objek milik pengguna lain (kerentanan *Object Enumeration* / BOLA oracle). Dengan menyatukan klausa kepemilikan `...cakupanItem(p)` langsung di `WHERE` SQL (`findFirst`/`updateMany`/`deleteMany`), respons untuk ID yang tidak ada dan ID milik orang lain identik (`404`), sehingga penyerang tidak dapat memetakan ID valid milik akun lain. Sebaliknya, `403 Forbidden` tetap digunakan untuk penolakan berbasis peran (*function-level*, seperti `PENGGUNA` memanggil `GET /api/v1/pengguna`) karena keberadaan endpoint itu sendiri bersifat publik secara arsitektural.

---

## 6. Kendala dan Penyelesaian

1. **Bentrok nama model `User` & `Session` pada `prisma/schema.prisma`**:
   - *Kendala*: Proyek JagaMedis sudah memiliki model `User` (`users` dengan `username`, `passwordHash`, enum `UserRole`) dan `Session` (`sessions` dengan PK `token`) yang digunakan oleh 4 peran klinis dan 129 uji Vitest sebelumnya.
   - *Penyelesaian*: Menerapkan koeksistensi melalui `modelName` pada `lib/auth.ts` (`authUser`, `authSession`, `authAccount`, `authVerification`) sehingga `npx auth@latest generate` menambahkan 4 tabel terpisah tanpa menimpa skema HIS JagaMedis.
2. **CLI `npx auth@latest generate` gagal akibat `import "server-only"`**:
   - *Kendala*: CLI Better Auth menolak memuat `lib/auth.ts` selama `lib/db/prisma.ts` masih mengimpor `"server-only"`.
   - *Penyelesaian*: Melepas sementara baris `import "server-only";` di `lib/db/prisma.ts` saat menjalankan `npx auth@latest generate --yes`, lalu segera mengembalikannya tepat setelah skema selesai di-generate.
3. **Bentrok pengalihan `/admin/*` di `proxy.ts` dengan uji RBAC lama**:
   - *Kendala*: Uji `tests/access-control.test.ts` (`N01`) menguji bahwa `/admin/siem-monitor` tanpa sesi dialihkan ke `/login`, sedangkan Modul 10 membutuhkan pengalihan optimistik Better Auth ke `/masuk`.
   - *Penyelesaian*: Memisahkan prefiks rute Better Auth (`/dasbor`, `/admin/pengguna`) di `proxy.ts` menggunakan `getSessionCookie(request)` ke `/masuk`, sementara rute HIS JagaMedis (`/pasien`, `/staf`, `/nakes`, `/beranda`, `/admin/siem-monitor`, dll.) tetap diarahkan ke `/login`.
4. **Signature `jsonOk` pada `app/api/v1/pengguna/route.ts`**:
   - *Kendala*: Sempat meneruskan objek `{ headers }` sebagai argumen ke-2 `jsonOk`, yang terdeteksi langsung oleh `npx tsc --noEmit` (`TS2345`) dan memicu HTTP `500` pada uji `curl` `ADMIN`.
   - *Penyelesaian*: Memperbaiki pemanggilan menjadi `jsonOk(daftarPengguna, 200, { "Cache-Control": "no-store" })` sesuai signature `lib/api/problem.ts`, lalu menguji ulang hingga kembali `200 OK` dan `0` galat TypeScript.

---

## 7. Catatan Pemanfaatan AI

- **Alat**: Google Antigravity (Gemini Models).
- **Perintah utama yang digunakan**: Penyiapan lingkungan `better-auth@1.7.30` dan secret `.env`; perancangan konfigurasi inti Better Auth & skema Prisma coexistence (`AuthUser`, `AuthSession`, `AuthAccount`, `AuthVerification`, `Faskes.pemilikId`); penyusunan alur autentikasi (`app/(auth)/actions.ts`, `/masuk`, `/daftar`, `TombolKeluar`, `prisma/jadikan-admin.ts`); penerapan otorisasi berlapis (`lib/otorisasi.ts`, `lib/dal.ts`, `proxy.ts`, `lib/layanan/item.ts`, `app/dasbor/*`, `/api/v1/items/[id]`, `/api/v1/pengguna`); pembuatan 10 uji otomatis Vitest & simulasi regresi IDOR; serta penyusunan dokumen teknis ini.
- **Bagian yang digunakan**: Struktur kode TypeScript, komponen formulir aksesibel WCAG 2.1 AA, Route Handler berstandar RFC 9457, skrip CLI admin, serta suite pengujian `it.each` pada `tests/api/akses-item.test.ts` dan `tests/aksi/hapus-item.test.ts`.
- **Cara memverifikasi**:
  1. Pemeriksaan statis penuh: `npx tsc --noEmit` (`0` error) dan `npm run lint` (`0` error, `0` warning).
  2. Validasi skema & migrasi nyata pada 2 basis data PostgreSQL terpisah (`resilio_health` via `npx prisma migrate dev --name auth-dan-pemilik` dan `produk_test` via `npm run db:test`).
  3. Pengujian langsung HTTP ke server lokal `http://localhost:3000`: pendaftaran 3 akun uji, promosi `admin@contoh.test`, uji injeksi `"role": "ADMIN"`, uji `GET /dasbor` tanpa cookie (`307`) & dengan cookie palsu (ditolak `sesiWajib()`), uji `GET /api/v1/pengguna` (`401`/`403`/`200`), serta uji isolasi `DELETE /api/v1/items/[id]` (`401`/`400`/`404`/`204`).
  4. Pengujian otomatis Vitest penuh (`npx vitest run` → **18/18 berkas, 139/139 lulus**) beserta uji regresi dengan melepas sementara filter `cakupanItem` (membuktikan 2/2 uji IDOR gagal, lalu lulus kembali setelah dipulihkan).
