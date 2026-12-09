# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

- **Nama/NIM**   : Michael Alexander Newton (105224017)
- **Repositori** : https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber
- **Branch**     : `praktikum/modul-09`
- **Proyek**     : JagaMedis — Hospital Information System (Next.js 16.4.6 Cache Components, Prisma 7.10.1, PostgreSQL 17.6, Zod 4.6.7, Vitest 5.1.2, Node.js 24.21.0)

---

## 1. Layanan Eksternal

### 1.1 Identitas Layanan, Data, dan Ketentuan Pemakaian
- **Nama layanan**: Open-Meteo Weather Forecast API
- **URL dokumentasi**: https://open-meteo.com/en/docs
- **Endpoint yang dikonsumsi**: `GET https://api.open-meteo.com/v1/forecast` dengan parameter kueri `latitude=-6.23`, `longitude=106.78`, `current=temperature_2m`, dan `timezone=Asia/Jakarta` (dikonfigurasi melalui `CUACA_API_URL`).
- **Data yang diambil**:
  - `current.temperature_2m` (angka) dipetakan ke properti `suhuC: number` (derajat Celsius).
  - `current.time` (string waktu zona `Asia/Jakarta`) dipetakan ke properti `waktu: string`.
- **Ketentuan pemakaian**: Gratis untuk penggunaan non-komersial tanpa kunci API dengan kewajiban mencantumkan atribusi sumber (*sumber Open-Meteo*) serta menjaga penggunaan wajar (timeout 3 detik, hanya dipanggil dari sisi server melalui `import "server-only"`, tidak dipanggil langsung dari browser).

### 1.2 Variabel Lingkungan dan Isi `.env.example`
- **Nama environment variable yang digunakan (tanpa nilai rahasia)**:
  - `DATABASE_URL` (koneksi PostgreSQL; pada `.env.test` diarahkan ke basis data terpisah `produk_test`)
  - `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (konfigurasi kontainer/PostgreSQL lokal)
  - `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` (feature flag tombol demo peran)
  - `CUACA_API_URL` (URL layanan cuaca eksternal; pada `.env.local` mengarah ke `https://api.open-meteo.com/v1/forecast`, sedangkan pada `.env.test` sengaja disetel ke `https://api.open-meteo.invalid/v1/forecast` agar uji yang lupa melakukan mock langsung gagal)
  - `CUACA_API_KEY` (opsional / dikomentari di `.env.local` apabila suatu saat berpindah ke penyedia layanan cuaca berkunci API)
- `.env.local` dan `.env.test` terabaikan oleh `.gitignore`, sementara `!.env.example` diletakkan di bawah pola `.env*` agar `.env.example` ikut di-commit.

Isi aktual [`.env.example`](../../.env.example):

```dotenv
# Konfigurasi Lingkungan JagaMedis (salin ke .env / .env.local dan isi nilainya)
POSTGRES_USER=
POSTGRES_PASSWORD=
POSTGRES_DB=
DATABASE_URL=
NEXT_PUBLIC_ENABLE_DEMO_LOGIN=

# Layanan eksternal cuaca (Open-Meteo)
CUACA_API_URL=
CUACA_API_KEY=
```

### 1.3 Batas Waktu, Validasi, dan Fallback
Seluruh konsumsi layanan cuaca diisolasi pada [`lib/eksternal/cuaca.ts`](../../lib/eksternal/cuaca.ts) dengan baris pertama `import "server-only";`:
1. **Batas waktu (*Timeout*)**: Pemanggilan `fetch(url, { signal: AbortSignal.timeout(3000) })` membatasi waktu tunggu maksimal **3 detik** agar permintaan halaman tidak menggantung ketika jaringan eksternal melambat.
2. **Validasi respons**: Isi JSON divalidasi dengan `Zod` (`safeParse`) terhadap skema `{ current: { time: z.string(), temperature_2m: z.number() } }`.
3. **Fallback (tanpa melempar galat)**:
   - Jika `!res.ok`: mencatat `console.error("cuaca: status", res.status)` lalu mengembalikan `null`.
   - Jika `safeParse` gagal: mencatat `console.error("cuaca: format respons berubah")` lalu mengembalikan `null`.
   - Jika `fetch` atau parsing melempar galat (mis. `TypeError` karena DNS gagal atau `TimeoutError`): blok `catch` mencatat `console.error("cuaca: gagal", errorName)` (hanya nama galat) lalu mengembalikan `null`.
   - Pada Route Handler [`app/api/v1/cuaca/route.ts`](../../app/api/v1/cuaca/route.ts): nilai `null` diubah menjadi respons HTTP **`503 Service Unavailable`** berformat **RFC 9457 (`application/problem+json; charset=utf-8`)** melalui `problemResponse()` dengan `title: "Service Unavailable"` dan `detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat."`; sedangkan saat berhasil mengembalikan `200 OK` dengan header `Cache-Control: no-store`.
   - Pada komponen antarmuka [`components/KartuCuaca.tsx`](../../components/KartuCuaca.tsx): nilai `null` menampilkan degradasi anggun `<p role="status">` berborder amber (*"Data suhu kampus belum tersedia. Katalog tetap dapat digunakan."*).

### 1.4 Keluaran `curl -i` `GET /api/v1/cuaca` (Kondisi `200` dan `503`)

#### Kondisi Normal (`200 OK`, `CUACA_API_URL=https://api.open-meteo.com/v1/forecast`)
```http
HTTP/1.1 200 OK
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(self), microphone=(), geolocation=()
X-DNS-Prefetch-Control: off
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/json
Date: Wed, 09 Dec 2026 15:51:40 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":26.9,"waktu":"2026-12-09T22:45"}
```

#### Kondisi Layanan Tidak Terjangkau (`503 Service Unavailable`, `CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`)
```http
HTTP/1.1 503 Service Unavailable
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(self), microphone=(), geolocation=()
X-DNS-Prefetch-Control: off
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
content-type: application/problem+json; charset=utf-8
Date: Wed, 09 Dec 2026 15:54:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"https://jagamedis.id/problems/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
```

Log server Next.js pada saat uji `503`:
```text
cuaca: gagal TypeError
 GET /api/v1/cuaca 503 in 167ms (next.js: 81ms, application-code: 86ms)
```

---

## 2. Strategi Cache

### 2.1 Konfigurasi `next.config.ts` (Cache Components)
Konfigurasi aktual pada [`next.config.ts`](../../next.config.ts) mengaktifkan `cacheComponents: true` dan `partialPrefetching: true` tanpa menghapus header keamanan (`headers()`):

```typescript
import type { NextConfig } from "next";

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
```

### 2.2 Tabel Strategi Cache Data Bersama vs Per Pengguna

| Data / Sumber | Sifat Data | Modul / Rute | Strategi & Profil `cacheLife` | Tag (`cacheTag`) | Fungsi Pembatalan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Direktori Master `Faskes` + ringkasan dokter (`daftarFaskesPublik()`) | **Bersama** (publik lintas pengguna) | [`lib/layanan/faskes.ts`](../../lib/layanan/faskes.ts) -> `/pasien/faskes` | `"use cache"` + `cacheLife("hours")` | `"faskes"` | `revalidateTag("faskes", "max")` pada mutasi sukses `POST /api/v1/faskes`, `PATCH /api/v1/faskes/[id]`, `DELETE /api/v1/faskes/[id]`, dan `PATCH /api/v1/faskes/[id]/quarantine` |
| Data suhu cuaca eksternal Open-Meteo (`ambilCuaca()`) | **Bersama (dinamis / real-time)** | [`lib/eksternal/cuaca.ts`](../../lib/eksternal/cuaca.ts), [`components/KartuCuaca.tsx`](../../components/KartuCuaca.tsx), `GET /api/v1/cuaca` | **Tidak di-cache** (dibungkus `<Suspense>` sendiri di halaman katalog; `Cache-Control: no-store` pada API) | *(tidak ada)* | *(tidak berlaku)* |
| Sesi autentikasi, RME terenkripsi, antrean, dan izin akses (`sessions`, `medical_records`, `appointments`, `access_grants`) | **Per pengguna** (rahasia / RBAC) | `features/{auth,appointments,medical-records}/*`, `/api/auth/session` | **Tidak di-cache secara publik** (verifikasi sesi PostgreSQL per permintaan) | *(tidak ada)* | Validasi langsung ke PostgreSQL / `revalidatePath` per aksi |

### 2.3 Hasil Pengamatan Waktu `"Data diambil pukul HH.MM.SS WIB"` (Sebelum & Sesudah `PATCH`)

Pengamatan dilakukan pada `http://localhost:3000/pasien/faskes` dengan mutasi `PATCH /api/v1/faskes/FAS-01` (mengubah `kontak` dari `"(0274) 587333"` menjadi `"(0274) 587334"` menggunakan sesi `admin` via `POST /api/auth/session`):

| Tahap Pengamatan | Nilai `Data diambil pukul ... WIB` | Kontak `FAS-01` yang Tampil | Keterangan Perilaku Cache |
| :--- | :--- | :--- | :--- |
| Muat ulang ke-1 (sebelum `PATCH`) | ![Muat Ulang Ke-1](image-28.png) | `(0274) 587333` | Mengisi cache awal `"use cache"` (`cacheLife("hours")`) |
| Muat ulang ke-2 & ke-3 (sebelum `PATCH`) | ![Muat Ulang Ke-2](image-29.png) ![Muat Ulang Ke-3](image-30.png)| `(0274) 587333` | *Cache hit* (stempel waktu tetap sama, tanpa kueri ulang PostgreSQL) |
| Muat ulang ke-1 **sesudah** `PATCH` | ![alt text](image-31.png) | `(0274) 587333` (data lama) | *Stale-while-revalidate*: salinan *stale* dikirim dulu sembari memicu penyegaran cache di latar belakang |
| Muat ulang ke-2 **sesudah** `PATCH` | ![alt text](image-32.png) | `(0274) 587334` (data baru) | Cache telah selesai diperbarui di latar belakang; data & stempel waktu terbaru tampil |

---

## 3. Kondisi Antarmuka

Halaman katalog [`app/(dashboard)/pasien/faskes/page.tsx`](../../app/(dashboard)/pasien/faskes/page.tsx) memisahkan aliran pemuatan data katalog (`daftarFaskesPublik()` ter-cache) dari komponen cuaca [`components/KartuCuaca.tsx`](../../components/KartuCuaca.tsx) (tidak di-cache, dibungkus `<Suspense>` sendiri), serta dilengkapi [`loading.tsx`](../../app/(dashboard)/pasien/faskes/loading.tsx) dan [`error.tsx`](../../app/(dashboard)/pasien/faskes/error.tsx).

### 3.1 Kondisi Memuat (`loading.tsx` / Fallback `<Suspense>`)
- Kerangka pemuatan pada [`app/(dashboard)/pasien/faskes/loading.tsx`](../../app/(dashboard)/pasien/faskes/loading.tsx) menggunakan `<main aria-busy="true">`, teks aksesibilitas `<span className="sr-only">Memuat katalog…</span>`, placeholder header, 3 kartu ringkasan (`grid-cols-1 sm:grid-cols-3`), panel filter, dan grid 2 kolom (`grid-cols-1 md:grid-cols-2 gap-5`) beranimasi `animate-pulse`.
- Batas `<Suspense>` milik `KartuCuaca` menampilkan fallback `"Memuat suhu kampus…"`.

![Kondisi Memuat Katalog Faskes](image-33.png)

### 3.2 Kondisi Sebagian (Layanan Cuaca Gagal — Katalog Tetap Tampil)
- Diuji dengan mengubah sementara `CUACA_API_URL` pada `.env.local` ke `https://api.open-meteo.invalid/v1/forecast` lalu me-restart dev server.
- Seluruh daftar fasilitas kesehatan tetap tampil penuh, sementara `KartuCuaca` merender `<p role="status">` berborder amber berisi *"Data suhu kampus belum tersedia. Katalog tetap dapat digunakan."*

![Kondisi Sebagian KartuCuaca](image-34.png)

### 3.3 Kondisi Galat (`error.tsx`) dan Pemulihan via `Coba lagi`
- Diuji dengan menambahkan sementara `throw new Error("uji error.tsx");` di baris pertama `FaskesSearchPage()` ([`app/(dashboard)/pasien/faskes/page.tsx`](../../app/(dashboard)/pasien/faskes/page.tsx)), menutup dev overlay, lalu menghapus baris uji dan menekan tombol **"Coba lagi"** (`retry()`).
- [`app/(dashboard)/pasien/faskes/error.tsx`](../../app/(dashboard)/pasien/faskes/error.tsx) menampilkan `<main role="alert">` berjudul **"Katalog gagal dimuat"**, pesan *"Periksa koneksi Anda, lalu coba lagi."*, mencatat `console.error("galat katalog", error.digest)`, dan menjaga sesi serta tata letak dashboard tetap utuh.

![Kondisi Galat Katalog error.tsx](image-35.png)

---

## 4. Pengujian API

### 4.1 Konfigurasi Vitest & Isolasi Basis Data Uji (`produk_test`)
- Konfigurasi [`vitest.config.mts`](../../vitest.config.mts) memuat variabel dari `.env.test` melalui `loadEnv(mode, process.cwd(), "")`, memakai `environment: "node"`, `fileParallelism: false`, `unstubGlobals: true`, serta `resolve.alias["@"]` dan `tsconfigPaths()`.
- Basis data uji `produk_test` dibuat terpisah dari basis data pengembangan `resilio_health` dan dimigrasi melalui `npm run db:test` (`dotenv -e .env.test -- prisma migrate deploy`, 4 berkas migrasi diterapkan).
- Setiap `beforeEach` di `tests/api/faskes.test.ts` dan `tests/api/faskes-id.test.ts` menjalankan `assertTestDatabase()` (menolak eksekusi jika `DATABASE_URL` tidak memuat `produk_test`).
- **Verifikasi isolasi `resilio_health` (`SELECT current_database() AS db, COUNT(*)::int AS total FROM faskes`)**:
  - Sebelum `npm run test:run`: `{"db":"resilio_health","total":4}`
  - Sesudah `npm run test:run`: `{"db":"resilio_health","total":4}`

### 4.2 Tabel Kasus Uji API & Layanan Eksternal (Merujuk [`docs/api/openapi.yaml`](../api/openapi.yaml))

| No | Berkas Uji | Endpoint / Unit | Skenario | Status Harapan (OpenAPI) | Hasil Aktual |
| :-: | :--- | :--- | :--- | :---: | :---: |
| 1 | `tests/api/faskes.test.ts` | `GET /api/v1/faskes` | Daftar faskes normal (1 data sintetis + `meta` pagination) | `200` | **Lulus** |
| 2 | `tests/api/faskes.test.ts` | `GET /api/v1/faskes?limit=51` | Query `limit` melebihi `maximum: 50` | `400` (`application/problem+json`) | **Lulus** |
| 3 | `tests/api/faskes.test.ts` | `GET /api/v1/faskes?tipe=APOTEK` | Query `tipe` di luar enum `FaskesType` | `400` (`application/problem+json`) | **Lulus** |
| 4 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` | Payload valid (sesi `admin`) + header `Location` + `revalidateTag("faskes", "max")` | `201` + `Location` | **Lulus** |
| 5 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` (`it.each`) | Body JSON rusak (`{"nama":"RS JSON Rusak"`) + tidak memanggil `revalidateTag` | `400` (`application/problem+json`) | **Lulus** |
| 6 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` (`it.each`) | Field wajib kosong + tidak memanggil `revalidateTag` | `422` (`application/problem+json`) | **Lulus** |
| 7 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` (`it.each`) | Nilai `tipe` di luar enum `FaskesType` (`"APOTEK"`) + tidak memanggil `revalidateTag` | `422` (`application/problem+json`) | **Lulus** |
| 8 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` | Tanpa cookie sesi `resilio_session_token` | `401` (`application/problem+json`) | **Lulus** |
| 9 | `tests/api/faskes.test.ts` | `POST /api/v1/faskes` | Duplikasi kunci unik `kodeFaskes` | `409` (`application/problem+json`) | **Lulus** |
| 10 | `tests/api/faskes-id.test.ts` | `GET /api/v1/faskes/{id}` | ID faskes sintetis yang ada (`FaskesWithDoctors`) | `200` | **Lulus** |
| 11 | `tests/api/faskes-id.test.ts` | `GET /api/v1/faskes/{id}` | Format path ID ilegal (`"x"`, melanggar pola 3–36 karakter) | `400` (`application/problem+json`) | **Lulus** |
| 12 | `tests/api/faskes-id.test.ts` | `GET /api/v1/faskes/{id}` | Format ID valid tetapi tidak ada di `produk_test` (`FAS-999999`) | `404` (`application/problem+json`) | **Lulus** |
| 13 | `tests/api/faskes-id.test.ts` | `PATCH /api/v1/faskes/{id}` | Pembaruan parsial valid (`nama`, `kontak`) + `revalidateTag("faskes", "max")` | `200` | **Lulus** |
| 14 | `tests/api/faskes-id.test.ts` | `PATCH /api/v1/faskes/{id}` | Body kosong `{}` (melanggar `minProperties: 1`) + tidak memanggil `revalidateTag` | `422` (`application/problem+json`) | **Lulus** |
| 15 | `tests/api/faskes-id.test.ts` | `PATCH /api/v1/faskes/{id}` | ID tidak ditemukan (`FAS-999999`) | `404` (`application/problem+json`) | **Lulus** |
| 16 | `tests/api/faskes-id.test.ts` | `DELETE /api/v1/faskes/{id}` -> `GET` | Hapus faskes sintetis (`204`, body kosong, `revalidateTag`) lalu `GET` ulang (`404`) | `204` lalu `404` | **Lulus** |
| 17 | `tests/api/faskes-id.test.ts` | `DELETE /api/v1/faskes/{id}` | Hapus ID yang tidak ada (`FAS-999999`) | `404` (`application/problem+json`) | **Lulus** |
| 18 | `tests/api/cuaca.test.ts` | `GET /api/v1/cuaca` | `ambilCuaca()` tiruan berhasil + header `Cache-Control: no-store` | `200` + `no-store` | **Lulus** |
| 19 | `tests/api/cuaca.test.ts` | `GET /api/v1/cuaca` | `ambilCuaca()` tiruan mengembalikan `null` | `503` (`application/problem+json`) | **Lulus** |
| 20 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Respons Open-Meteo valid -> `{ suhuC: 31.2, waktu: "2026-10-16T15:30" }` & URL memuat `current=temperature_2m` | Nilai `Cuaca` | **Lulus** |
| 21 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Status HTTP `503` dari layanan eksternal | `null` | **Lulus** |
| 22 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Format respons berubah `{ current: { temp: "panas" } }` | `null` | **Lulus** |
| 23 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | `fetch` melempar `DOMException("habis", "TimeoutError")` | `null` | **Lulus** |

### 4.3 Keluaran Terbaru `npm run test:run` dan `npx @redocly/cli lint docs/api/openapi.yaml`

#### Keluaran `npm run test:run`
```text
> jagamedis@0.3.5 test:run
> vitest run

 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ tests/api/faskes-id.test.ts (8 tests) 11072ms
 ✓ tests/api/faskes.test.ts (9 tests) 11046ms
 ✓ tests/v034-auth-hardening-ux.test.ts (4 tests) 686ms
 ✓ tests/phase2-end-to-end.test.ts (4 tests) 208ms
 ✓ tests/v035-kyd-register-ui.test.ts (3 tests) 175ms
 ✓ tests/phase3-architecture-pwa.test.ts (4 tests) 124ms
 ✓ tests/transaction.test.ts (2 tests) 97ms
 ✓ tests/phase1-security-crypto.test.ts (7 tests) 93ms
 ✓ tests/phase4-ui-a11y-devops.test.ts (4 tests) 19ms
 ✓ tests/v035-rest-api-v1.test.ts (19 tests) 14ms
 ✓ tests/eksternal/cuaca.test.ts (4 tests) 12ms
 ✓ tests/access-control.test.ts (20 tests) 11ms
 ✓ tests/crypto.test.ts (8 tests) 7ms
 ✓ tests/validations.test.ts (15 tests) 5ms
 ✓ tests/api/cuaca.test.ts (2 tests) 4ms

 Test Files  15 passed (15)
      Tests  113 passed (113)
   Start at  23:46:32
   Duration  25.28s (tests 96%, import 3%)
```

#### Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`
```text
No configurations were provided -- using built in recommended configuration by default.

validating docs/api/openapi.yaml...
[1] docs/api/openapi.yaml:18:10 at #/servers/0/url

Server `url` should not point to example.com or localhost.

Warning was generated by the no-server-example.com rule.

[2] docs/api/openapi.yaml:286:7 at #/paths/~1cuaca/get/responses

Operation must have at least one `4XX` response.

Warning was generated by the operation-4xx-response rule.

docs/api/openapi.yaml: validated in 26ms

Woohoo! Your API description is valid.
You have 2 warnings.
```

### 4.4 Tautan Koleksi Postman yang Diperbarui
- **Tautan koleksi Postman / Bruno**: `/Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes/docs/api/thunder-collection_postman_JagaMedis REST API v1 — Master Faskes.json`

### 4.5 Bukti Uji Mutasi (Sebelum dan Sesudah Pengembalian)

#### Saat Kode Dirusak Sementara (`parseJsonBody` di [`lib/api/problem.ts`](../../lib/api/problem.ts) mengubah status validasi `POST` dari `422` menjadi `400`)
```text
 FAIL  tests/api/faskes.test.ts > API v1 Koleksi Faskes (/api/v1/faskes) > POST /api/v1/faskes mengembalikan 422 Problem Details untuk field wajib kosong dan tidak memanggil revalidateTag
 FAIL  tests/api/faskes.test.ts > API v1 Koleksi Faskes (/api/v1/faskes) > POST /api/v1/faskes mengembalikan 422 Problem Details untuk nilai enum tipe di luar pilihan FaskesT… dan tidak memanggil revalidateTag
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400

 ❯ tests/api/faskes.test.ts:245:26
    243|       const res = await POST(makeAdminPostRequest(rawBody));
    244|
    245|       expect(res.status).toBe(expectedStatus);
       |                          ^

 Test Files  1 failed | 14 passed (15)
      Tests  2 failed | 111 passed (113)
```

#### Setelah Kode Dikembalikan ke `422`
- Verifikasi `git diff lib/api/problem.ts` memastikan tidak ada sisa mutasi (hanya penambahan slug `"service-unavailable"` dari Bagian 1).
- Eksekusi ulang `npm run test:run` kembali hijau: **`Test Files 15 passed (15)`**, **`Tests 113 passed (113)`**.

---

## 5. Keputusan Teknis

1. **Alasan Pemilihan Profil `cacheLife("hours")` pada `daftarFaskesPublik()`**:
   - Data master fasilitas kesehatan (`Faskes`) merupakan direktori bersama lintas pengguna yang jarang berubah setiap detik, namun tetap perlu mengikuti pembaruan administratif harian (perubahan kontak, spesialisasi, atau status karantina). Profil `"hours"` menekan beban kueri berulang ke PostgreSQL (terverifikasi dari log dev server: `216ms` pada permintaan pertama turun menjadi `25ms` pada *cache hit*), sementara konsistensi saat mutasi tetap dijamin oleh invalidasi eksplisit berbasis tag `"faskes"`.
2. **Alasan Pemilihan `revalidateTag("faskes", "max")` dan Bukan `{ expire: 0 }` atau `updateTag`**:
   - Pada Route Handler (`POST`, `PATCH`, `DELETE /api/v1/faskes*`), Next.js 16 tidak mengizinkan `updateTag` (khusus Server Action) dan merekomendasikan `revalidateTag(tag, "max")` dengan dua argumen.
   - Profil `"max"` menerapkan semantik **stale-while-revalidate (SWR)**: pengguna yang mengakses `/pasien/faskes` pertama kali sesudah mutasi langsung menerima salinan cache *stale* secara cepat tanpa memblokir kueri DB, sambil memicu penyegaran cache di latar belakang untuk permintaan berikutnya. Sebaliknya, `{ expire: 0 }` akan memaksa permintaan berikutnya menunggu (*blocking cache miss*) sehingga meningkatkan latensi ekor pada halaman katalog publik.
   - Selain itu, `revalidatePath("/pasien/faskes")` dilepas dari Route Handler Faskes agar tidak menimpa perilaku SWR milik `revalidateTag("faskes", "max")`.
3. **Alasan Pemilihan Teknik Tiruan (`vi.mock` vs `vi.stubGlobal`)**:
   - `vi.mock` digunakan untuk mengganti ketergantungan pada tingkat *module loader* sebelum impor handler dijalankan (`server-only` agar modul server dapat diuji di Vitest Node, `next/cache` untuk memverifikasi argumen pemanggilan `revalidateTag("faskes", "max")` di luar konteks server Next.js, serta `@/lib/eksternal/cuaca` pada uji Route Handler `tests/api/cuaca.test.ts` agar uji fokus pada kontrak HTTP `200`/`503`).
   - `vi.stubGlobal("fetch", vi.fn(...))` dipadukan dengan `unstubGlobals: true` digunakan pada `tests/eksternal/cuaca.test.ts` karena `fetch` adalah API global runtime, sehingga keempat skenario (sukses, status `503`, skema berubah, dan `DOMException TimeoutError`) dapat diuji secara deterministik dan cepat tanpa pernah memanggil server Open-Meteo asli.

---

## 6. Kendala dan Penyelesaian

1. **Konflik Peer Dependency `@types/node` saat Pemasangan Vitest 5**:
   - *Kendala*: `npm install -D vitest vite vite-tsconfig-paths dotenv-cli` sempat gagal dengan `ERESOLVE` karena `vitest@5.1.2` mensyaratkan `@types/node@"^22.0.0 || >=24.0.0"`, sedangkan `package.json` lama masih memakai `@types/node@^20`.
   - *Penyelesaian*: Memutakhirkan `@types/node` ke `^24` agar selaras dengan runtime lokal Node.js `v24.21.0` tanpa perlu `--legacy-peer-deps`.
2. **Resolusi Path Alias `@/*` pada Vitest 5 (`Cannot find package '@/lib/db/prisma'`)**:
   - *Kendala*: Berkas uji di dalam `tests/` gagal me-resolve alias `@/*` saat hanya mengandalkan `vite-tsconfig-paths` karena [`tsconfig.json`](../../tsconfig.json) mengecualikan direktori `tests` (`"exclude": ["node_modules", "tests"]`).
   - *Penyelesaian*: Menambahkan `resolve.alias["@"]` berdampingan dengan `tsconfigPaths()` di [`vitest.config.mts`](../../vitest.config.mts) tanpa mengubah konfigurasi build Next.js.
3. **Peringatan `instant-unrendered-segment` dan `await params` Saat Mengaktifkan Cache Components**:
   - *Kendala*: Setelah `cacheComponents: true` dan `partialPrefetching: true` diaktifkan, dev server menampilkan peringatan `instant-unrendered-segment` pada halaman di bawah `DashboardLayout` (karena verifikasi sesi Zero-Trust klien menunda render `{children}`) dan pembacaan `await params` langsung pada dua halaman detail (`[patientId]` dan `[bookingId]`).
   - *Penyelesaian*: Membungkus pembacaan `await params` dalam `<Suspense>` pada kedua halaman detail serta menambahkan `export const instant = false` pada segmen Server Component yang dibungkus `DashboardLayout`, sambil tetap menjaga `"use cache"` dan gerbang Zero-Trust.
4. **Kunci Payload Autentikasi `POST /api/auth/session` dan Kompatibilitas Uji Lama pada `produk_test`**:
   - *Kendala*: Uji manual `curl` login admin awal gagal karena [`app/api/auth/session/route.ts`](../../app/api/auth/session/route.ts) menerima kunci `identifier` (bukan `username`); selain itu, 1 uji lama di `tests/v035-kyd-register-ui.test.ts` masih mencari teks filter di `page.tsx` yang dipindah ke `FaskesCatalogClient.tsx`, dan 4 berkas uji lama proyek membutuhkan data seed di `produk_test`.
   - *Penyelesaian*: Menggunakan kunci `identifier` pada `curl` login admin, memperbarui `tests/v035-kyd-register-ui.test.ts` untuk membaca gabungan `page.tsx` + `FaskesCatalogClient.tsx`, serta memulihkan seed `produk_test` di `afterAll` uji API sehingga seluruh `15/15` berkas (`113/113` uji) lulus dalam satu kali `npm run test:run`.
5. **Font `Montserrat` Jatuh ke Fallback Saat Dev Server Berjalan di Bawah Proxy Sesi Agen**:
   - *Kendala*: Dev server yang sempat dijalankan di proses latar belakang agen mewarisi variabel proxy sesi sehingga `next/font/google` gagal mengunduh `Montserrat`.
   - *Penyelesaian*: Menghentikan dev server latar belakang dan menjalankan `npm run dev` langsung di terminal lokal tanpa mengubah `app/layout.tsx`.
6. **Kendala Pribadi Tambahan**:
   - `[ISI: Tambahkan kendala pribadi lain yang dialami selama pengamatan browser, Postman, atau pengujian manual (hapus poin ini bila tidak ada)]`

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Antigravity (Google Deepmind AI coding assistant).
- **Ringkasan perintah utama yang diberikan per bagian**:
  1. *Eksplorasi & penyiapan branch*: Membaca struktur proyek (`package.json`, `next.config.ts`, `prisma/schema.prisma`, `app/api/v1`, `lib/api/problem.ts`, `lib/db/prisma.ts`, `docs/api/openapi.yaml`, halaman katalog `/pasien/faskes`), memetakan entitas asli (`Faskes`), dan menyiapkan branch `praktikum/modul-09`.
  2. *Persiapan Modul 9*: Memeriksa endpoint Modul 8 dan `tsc`, memasang `server-only` serta paket Vitest 5, membuat basis data uji terpisah `produk_test`, membuat `.env.test` yang diabaikan `.gitignore`, menambahkan skrip `db:test`, menjalankan migrasi dan `prisma generate`.
  3. *Bagian 1*: Menyiapkan `.env.local` & `.env.example`, mengimplementasikan `lib/eksternal/cuaca.ts` (`server-only`, Zod, timeout 3 detik, fallback `null`), membuat `GET /api/v1/cuaca`, memperbarui `docs/api/openapi.yaml`, menguji `curl` kondisi `200` dan `503`, serta menjalankan Redocly lint.
  4. *Bagian 2*: Mengaktifkan `cacheComponents: true` dan `partialPrefetching: true`, membuat fungsi ter-cache `daftarFaskesPublik()` di `lib/layanan/faskes.ts`, mengonversi `/pasien/faskes` dengan stempel waktu `WIB`, menambahkan `revalidateTag("faskes", "max")` pada mutasi API, serta memberikan panduan pengamatan manual browser + `curl PATCH`.
  5. *Bagian 3*: Membuat `components/KartuCuaca.tsx`, memasangnya di `/pasien/faskes` dengan `<Suspense>`, membuat `loading.tsx` dan `error.tsx` (`retry`), lalu memandu pengujian bertahap tiga kondisi (a: cuaca `.invalid`, b: `throw new Error("uji error.tsx")`, c: hapus baris uji dan klik `Coba lagi`) hingga `git diff` bersih.
  6. *Bagian 4*: Membuat `vitest.config.mts`, menyusun tabel rencana uji dari `docs/api/openapi.yaml` sebelum menulis kode uji, mengimplementasikan `tests/api/faskes.test.ts` dan `tests/api/faskes-id.test.ts`, menjalankan `npm run test:run`, serta membuktikan jumlah baris `faskes` di `resilio_health` tidak berubah.
  7. *Bagian 5*: Menulis `tests/eksternal/cuaca.test.ts` (`vi.stubGlobal`) dan `tests/api/cuaca.test.ts` (`vi.mock`), menjalankan uji mutasi `422 -> 400` dan mengembalikannya, menjalankan verifikasi akhir (`test:run`, `tsc`, `lint`, Redocly lint), serta memberikan panduan `git commit`/`push`/PR.
  8. *Dokumentasi*: Menyusun draf Dokumen Teknis di `docs/praktikum/modul-09.md` berdasarkan kode, konfigurasi, dan keluaran nyata dari repositori tanpa mengarang data.
- **Bagian yang digunakan**:
  - Implementasi dan pembaruan pada [`lib/eksternal/cuaca.ts`](../../lib/eksternal/cuaca.ts), [`app/api/v1/cuaca/route.ts`](../../app/api/v1/cuaca/route.ts), [`lib/api/problem.ts`](../../lib/api/problem.ts), [`docs/api/openapi.yaml`](../api/openapi.yaml), [`next.config.ts`](../../next.config.ts), [`lib/layanan/faskes.ts`](../../lib/layanan/faskes.ts), [`components/KartuCuaca.tsx`](../../components/KartuCuaca.tsx), [`app/(dashboard)/pasien/faskes/{page.tsx,FaskesCatalogClient.tsx,loading.tsx,error.tsx}`](../../app/(dashboard)/pasien/faskes/page.tsx), [`app/api/v1/faskes/`](../../app/api/v1/faskes/route.ts), [`vitest.config.mts`](../../vitest.config.mts), 4 berkas uji baru di `tests/api/` & `tests/eksternal/`, serta draf laporan ini.
- **Cara memverifikasi**:
  1. Memeriksa langsung tabel rencana uji terhadap kontrak [`docs/api/openapi.yaml`](../api/openapi.yaml) sebelum berkas uji ditulis.
  2. Menjalankan sendiri perintah `curl` login admin dan `PATCH /api/v1/faskes/FAS-01`, serta mengamati langsung perilaku cache (muat ulang 3× sebelum `PATCH`, muat ulang 2× sesudah `PATCH`) dan 3 kondisi antarmuka (memuat, sebagian, galat `error.tsx` + pemulihan `Coba lagi`) di browser.
  3. Memastikan `npm run test:run` (`15/15` berkas, `113/113` uji), `npx tsc --noEmit`, `npm run lint`, dan `npx @redocly/cli lint docs/api/openapi.yaml` semuanya lulus, uji mutasi `422 -> 400` gagal tepat sasaran, `git diff` bersih dari perubahan sementara, serta `.env.local` dan `.env.test` tidak terlacak Git.
