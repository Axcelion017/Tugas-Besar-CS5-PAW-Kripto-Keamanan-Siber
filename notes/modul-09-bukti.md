# Catatan Bukti Sementara — Praktikum Modul 9 (JagaMedis)

## Bagian 1 — Konsumsi Layanan Eksternal (`GET /api/v1/cuaca`)

### 1.1 Keluaran `curl -i` — Kondisi Normal (`200 OK`, `CUACA_API_URL=https://api.open-meteo.com/v1/forecast`)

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

### 1.2 Keluaran `curl -i` — Kondisi Layanan Tidak Terjangkau (`503 Service Unavailable`, `CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`)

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

Log server Next.js saat pengujian 503:
```text
cuaca: gagal TypeError
 GET /api/v1/cuaca 503 in 167ms (next.js: 81ms, application-code: 86ms)
```

### 1.3 Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`

```text
validating docs/api/openapi.yaml...
docs/api/openapi.yaml: validated in 52ms

Woohoo! Your API description is valid.
You have 2 warnings.
```
(Peringatan non-blocking: `no-server-example.com` pada `http://localhost:3000/api/v1` dan `operation-4xx-response` pada `GET /cuaca` karena operasi tanpa parameter kueri hanya mendefinisikan respons `200` dan `503`.)

---

## Bagian 4 — Pengujian Integrasi API dengan Vitest (`produk_test`)

### 4.1 Keluaran `npm run test:run`

```text
> jagamedis@0.3.5 test:run
> vitest run

 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ tests/v035-kyd-register-ui.test.ts (3 tests) 244ms
 ✓ tests/phase2-end-to-end.test.ts (4 tests) 202ms
 ✓ tests/phase3-architecture-pwa.test.ts (4 tests) 132ms
 ✓ tests/phase1-security-crypto.test.ts (7 tests) 91ms
 ✓ tests/transaction.test.ts (2 tests) 99ms
 ✓ tests/v034-auth-hardening-ux.test.ts (4 tests) 722ms
 ✓ tests/api/faskes-id.test.ts (8 tests) 11067ms
 ✓ tests/api/faskes.test.ts (9 tests) 11112ms
 ✓ tests/phase4-ui-a11y-devops.test.ts (4 tests) 36ms
 ✓ tests/v035-rest-api-v1.test.ts (19 tests) 15ms
 ✓ tests/access-control.test.ts (20 tests) 11ms
 ✓ tests/crypto.test.ts (8 tests) 7ms
 ✓ tests/validations.test.ts (15 tests) 5ms

 Test Files  13 passed (13)
      Tests  107 passed (107)
   Start at  23:30:38
   Duration  25.46s (tests 96%, import 3%, transform 1%)
```

### 4.2 Verifikasi Isolasi Basis Data Pengembangan (`resilio_health`)

- **Sebelum `npm run test:run`**: `SELECT current_database() AS db, COUNT(*)::int AS total FROM faskes` -> `{"db":"resilio_health","total":4}`
- **Sesudah `npm run test:run`**: `SELECT current_database() AS db, COUNT(*)::int AS total FROM faskes` -> `{"db":"resilio_health","total":4}`
- Kesimpulan: Seluruh operasi `deleteMany()` dan data sintetis hanya dieksekusi di basis data `produk_test`; basis data pengembangan `resilio_health` tetap utuh (**4 baris sebelum = 4 baris sesudah**).

---

## Bagian 5 — Uji Unit Layanan Eksternal (`cuaca`), Uji Mutasi, dan Verifikasi Akhir

### 5.1 Bukti Uji Mutasi (Status Validasi `POST` Diubah Sementara `422` -> `400`)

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
(Setelah dikembalikan ke `422`, `git diff lib/api/problem.ts` hanya menyisakan penambahan slug `"service-unavailable"` dari Bagian 1 — tidak ada sisa mutasi.)

### 5.2 Keluaran Verifikasi Akhir (`npm run test:run` Setelah Pengembalian Mutasi)

```text
 ✓ tests/api/faskes.test.ts (9 tests)
 ✓ tests/api/faskes-id.test.ts (8 tests)
 ✓ tests/eksternal/cuaca.test.ts (4 tests)
 ✓ tests/api/cuaca.test.ts (2 tests)
 ✓ (+ 11 berkas uji proyek lainnya)

 Test Files  15 passed (15)
      Tests  113 passed (113)
   Duration  25.26s
```
- `npx tsc --noEmit`: 0 galat.
- `npm run lint`: 0 galat, 0 peringatan.
- `npx @redocly/cli lint docs/api/openapi.yaml`: valid (0 galat, 2 peringatan non-blocking).
