# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

- **Nama/NIM**   : Michael Alexander Newton (105224017)
- **Repositori** : https://github.com/Axcelion017/Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber
- **Branch**     : `praktikum/modul-11`
- **Proyek**     : JagaMedis — Hospital Information System (Next.js `16.4.6`, Better Auth `1.7.30`, Prisma ORM `7.10.1`, PostgreSQL `17.6`, Zod `4.6.7`, Vitest `5.1.2`, Node.js `v24.21.0`)

---

## 1. Pernyataan Batas Etis dan Lingkungan Uji

### 1.1 Pernyataan Batas Etis Pengujian Keamanan
Selama mengikuti Praktikum Modul 11 (Laboratorium Keamanan Aplikasi Web) dan pengembangan proyek **JagaMedis**, seluruh pengujian keamanan mematuhi batas etis berikut:
1. **Target Pengujian**: Pengujian hanya dilakukan terhadap aplikasi milik sendiri (**JagaMedis**) atau target latihan resmi yang ditetapkan dosen/asisten praktikum. Tidak ada pemindaian, eksploitasi, atau pengujian terhadap situs, server, API pihak ketiga (seperti Open-Meteo), maupun aplikasi pihak lain tanpa izin tertulis.
2. **Lingkungan Pengujian**: Seluruh pengujian eksploitasi terkendali, uji regresi IDOR, dan uji batas laju hanya dijalankan pada lingkungan lokal terisolasi (`http://localhost:3000` dengan basis data PostgreSQL lokal), bukan pada server produksi, jaringan kampus, atau layanan publik bersama.
3. **Pengelolaan Data Uji & Kerahasiaan**: Seluruh pengujian hanya memakai akun dan data sintetis (`@contoh.test`), bukan data pribadi manusia nyata. Direktori `.lab/` telah ditambahkan ke [`.gitignore`](../../.gitignore) agar berkas cookie sesi (`.lab/ani.cookie`, `.lab/budi.txt`, `.lab/admin.cookie`) dan rahasia `.env` tidak pernah masuk ke repositori Git maupun dibagikan pada laporan.
4. **Tindakan Bila Menemukan Celah pada Produk Orang Lain**: Jika secara tidak sengaja menemukan celah keamanan pada produk/aplikasi milik rekan atau pihak lain, pengujian segera dihentikan tanpa eksploitasi lanjutan, tanpa mengunduh/mengubah data sensitif, tanpa publikasi terbuka, dan dilaporkan secara bertanggung jawab (*responsible disclosure*) hanya kepada pemilik sistem yang sah atau dosen/asisten pengampu.

### 1.2 Lingkungan Uji & Versi Terverifikasi
Pemeriksaan versi runtime dan pustaka pada branch `praktikum/modul-11`:

| Komponen | Versi Terpasang | Keterangan |
| :--- | :--- | :--- |
| Target Server | `http://localhost:3000` | Server dev Next.js (`GET /api/health` → `200 OK`, `database: "connected"`) |
| Node.js (`node -v`) | `v24.21.0` | Runtime lokal macOS |
| `next` | `16.4.6` | Memenuhi syarat minimal `16.3.8` (`cacheComponents: true`) |
| `better-auth` | `1.7.30` | Autentikasi terpadu (`users`, `sessions`, `accounts`, `verifications`) |
| `@prisma/client` | `7.10.1` | ORM PostgreSQL 17 (`@prisma/adapter-pg`) |
| Direktori Bukti & Lab | `docs/bukti/` & `.lab/` | `.lab/` terverifikasi diabaikan oleh `.gitignore` (`git check-ignore -v .lab/`) |

### 1.3 Akun & Item Sintetis yang Digunakan
Tiga akun sintetis didaftarkan melalui `POST http://localhost:3000/api/auth/sign-up/email`:

| Akun | Email | User ID | Peran DB → Peran Otorisasi ([`lib/dal.ts`](../../lib/dal.ts)) |
| :--- | :--- | :--- | :--- |
| **Ani** | `ani@contoh.test` | `qwsIqtndSIPMNX9JMP7UVEeQN8FIgjgI` | `pasien` → `PENGGUNA` |
| **Budi** | `budi@contoh.test` | `w5bDKN8ga0bWHQo2ZPUik1JbNUfkKPor` | `pasien` → `PENGGUNA` |
| **Admin** | `admin@contoh.test` | `4BFfWiqCEk4vO58M7PJV5Pbc5ecUGRVb` | `admin` (`VERIFIED`) → `ADMIN` (via [`prisma/jadikan-admin.ts`](../../prisma/jadikan-admin.ts)) |

Dua item milik **Ani** pada model [`Faskes`](../../prisma/schema.prisma) (entitas padanan `Item`, dengan `status: ACTIVE` sebagai padanan `tersedia: true` dan `QUARANTINED` sebagai padanan `tersedia: false`):
- **`FAS-MOD11-ANI-1`** (`FK-MOD11-ANI-01`) — *"Klinik Praktikum Ani Aktif"*, `status: ACTIVE`, `pemilikId: qwsIqtndSIPMNX9JMP7UVEeQN8FIgjgI`.
- **`FAS-MOD11-ANI-2`** (`FK-MOD11-ANI-02`) — *"Klinik Praktikum Ani Nonaktif"*, `status: QUARANTINED`, `pemilikId: qwsIqtndSIPMNX9JMP7UVEeQN8FIgjgI`.

---

## 2. Matriks Akses dan Uji Akses Tidak Sah

### 2.1 Matriks Akses Produk JagaMedis (Diperbarui dari Modul 10)
Sistem **JagaMedis** menegakkan prinsip *deny-by-default* di sisi server melalui `requireSession()` ([`features/auth/guard.ts`](../../features/auth/guard.ts)), `requireApiSession()` ([`lib/api/auth.ts`](../../lib/api/auth.ts)), serta lapisan DAL `ambilSesi()`/`sesiWajib()` ([`lib/dal.ts`](../../lib/dal.ts)) dan matriks `IZIN` ([`lib/otorisasi.ts`](../../lib/otorisasi.ts), memetakan peran non-admin ke `PENGGUNA` dan `admin` ke `ADMIN`).

| No | Aksi | Rute / Route Handler / Server Action | Tamu | `pasien` (`PENGGUNA`) | `staf` (`PENGGUNA`) | `nakes` (`PENGGUNA`) | `admin` (`ADMIN`) | Aturan Kepemilikan & Penegakan Server |
| :-: | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :--- |
| 1 | Melihat katalog publik faskes & pencarian item tersedia | `GET /api/v1/faskes`, `GET /api/v1/faskes/[id]`, `GET /api/v1/items?q=`, `GET /katalog/[id]` | Ya | Ya | Ya | Ya | Ya | Publik baca-saja; hanya menampilkan item tersedia (`status = ACTIVE`) dengan query terparameterisasi & validasi Zod. |
| 2 | Membuat / mengubah / menghapus master faskes nasional | `POST/PATCH/DELETE /api/v1/faskes`, `/api/v1/faskes/[id]` | `401` | `403` | `403` | `403` | Ya | Khusus `admin` via `requireApiSession(req, ["admin"])`; hapus mengembalikan `409 Conflict` bila masih ada relasi aktif (`onDelete: Restrict`). |
| 3 | Mengaktifkan Ransomware Kill-Switch (karantina faskes) | `PATCH /api/v1/faskes/[id]/quarantine`, `toggleFaskesKillSwitchServerAction` | `401` | `403` | `403` | `403` | Ya | Khusus `admin`; pelanggaran dicatat sebagai `IDOR_BLOCKED` (`CRITICAL`) ke `security_audit_logs`. |
| 4 | Membuat item faskes di dasbor (`item:buat`) | Server Action `buatItem` ([`app/dasbor/actions.ts`](../../app/dasbor/actions.ts)) → `buatItemMilik` | Ditolak | Ya | Ya | Ya | Ya | `pemilikId` selalu diisi dari `p.id` sesi aktif (bukan input formulir). |
| 5 | Melihat, mengubah, atau menghapus item dalam cakupan kepemilikan *(diperkeras di Modul 11)* | `GET/PATCH/DELETE /api/v1/items/[id]`, `hapusItem`, `/dasbor` | `401` / Redirect `/masuk` | Ya (milik sendiri) | Ya (milik sendiri) | Ya (milik sendiri) | Ya (semua) | `PATCH` memvalidasi `id` & body dengan `z.strictObject` (`422`), lalu `updateMany({ where: { id, ...cakupan } })`; `count === 0` memanggil `catatKejadian("akses_ditolak", ...)` dan mengembalikan `404` (anti-IDOR/enumerasi). |
| 6 | Melihat daftar pengguna DTO minimal (`pengguna:lihat`) | `GET /api/v1/pengguna` | `401` | `403` | `403` | `403` | Ya | Cek `ambilSesi()` (`401`) lalu `boleh(p, "pengguna:lihat")` (`403`); keluaran terbatas pada `{ id, name, email, role }`. |
| 7 | Mengelola anggota keluarga (*Family Proxy*) | `GET/POST/PATCH/DELETE /api/v1/patients/me/family-members` | `401` | Ya (milik sendiri) | `403` | `403` | `403` | Wajib `familyMember.patientId === session.id` dari sesi server. |
| 8 | Membaca rekam medis terenkripsi (RME) | `GET /api/v1/medical-records/[id]`, `getSingleMedicalRecordServerAction` | `401` | Ya (milik sendiri) | `403` | Ya (DPJP / `access_grants`) | Metadata saja (Zero-Knowledge) | `PUT`/`DELETE` ditolak `405 Method Not Allowed` (immutable Permenkes 24/2022). |
| 9 | Mencatat RME baru & addendum klinis | `POST /api/v1/medical-records`, `/addenda` | `401` | `403` | `403` | Ya (DPJP + faskes aktif) | `403` | Ditolak `403`/`423` bila faskes berstatus `QUARANTINED`. |
| 10 | Check-in, triase fisik, & penugasan DPJP | `POST .../check-in`, `PUT .../triage`, `POST .../assign-dpjp` | `401` | `403` | Ya (faskes sendiri) | Triase saja | Ya | Staf dibatasi pada `appointment.faskesId === session.faskesId`; `assign-dpjp` wajib PIN 6-digit pasien. |
| 11 | Mengelola sesi & pendaftaran akun | `/api/auth/[...all]`, `/api/v1/auth/session`, `app/(auth)/actions.ts` | Publik (`POST`) / `401` (`GET`) | Ya (sesi sendiri) | Ya (sesi sendiri) | Ya (sesi sendiri) | Ya (sesi sendiri) | `role` & `status` dikunci `input: false` di [`lib/auth.ts`](../../lib/auth.ts); pesan gagal seragam & batas laju login. |

### 2.2 Hasil Uji `PATCH` Budi terhadap Item Ani (A01: Sebelum vs Sesudah Mitigasi)

Target: `PATCH /api/v1/items/FAS-MOD11-ANI-1` (item milik **Ani**, `pemilikId: qwsIqtndSIPMNX9JMP7UVEeQN8FIgjgI`) menggunakan cookie sesi **Budi** (`.lab/budi.txt`, `w5bDKN8ga0bWHQo2ZPUik1JbNUfkKPor`).

#### a. Sebelum Mitigasi (`200 OK` — Bukti: [`docs/bukti/a01-sebelum.txt`](../bukti/a01-sebelum.txt))
Saat handler sementara hanya memeriksa `ambilSesi()` dan memanggil `prisma.faskes.update({ where: { id: validId.id }, ... })` tanpa filter kepemilikan (`// LAB, RENTAN: login diperiksa, kepemilikan tidak`), Budi berhasil mengubah `nama` item milik Ani:

```http
HTTP/1.1 200 OK
content-type: application/json
Date: Tue, 15 Dec 2026 08:49:45 GMT

{"data":{"id":"FAS-MOD11-ANI-1","kodeFaskes":"FK-MOD11-ANI-01","nama":"Diubah oleh Budi (Bukti A01 Sebelum Mitigasi)","tipe":"KLINIK_PRATAMA","alamat":"Jl. Praktikum Keamanan No. 11A, Bandung","kota":"Bandung","kontak":"022-7701101","status":"ACTIVE","pemilikId":"qwsIqtndSIPMNX9JMP7UVEeQN8FIgjgI","createdAt":"2026-12-15T08:44:30.201Z"}}
```
*(Setelah bukti dicatat, nama item `FAS-MOD11-ANI-1` langsung dikembalikan ke `"Klinik Praktikum Ani Aktif"`.)*

#### b. Sesudah Mitigasi (`404 Not Found` — Bukti: [`docs/bukti/a01-sesudah.txt`](../bukti/a01-sesudah.txt))
Setelah [`app/api/v1/items/[id]/route.ts`](../../app/api/v1/items/%5Bid%5D/route.ts) diperbaiki dengan validasi Zod `PatchItemIdSchema` + `z.strictObject` (`422`), pembatasan `const cakupan = pengguna.peran === "ADMIN" ? {} : { pemilikId: pengguna.id };`, `prisma.faskes.updateMany({ where: { id: id.data, ...cakupan } })`, serta pemanggilan `catatKejadian("akses_ditolak", ...)` ([`lib/audit-log.ts`](../../lib/audit-log.ts)) saat `hasil.count === 0`:

```http
HTTP/1.1 404 Not Found
content-type: application/problem+json; charset=utf-8
Date: Tue, 15 Dec 2026 08:53:28 GMT

{"type":"https://jagamedis.id/problems/not-found","title":"Not Found","status":404,"detail":"Item tidak ditemukan.","instance":"/api/v1/items/FAS-MOD11-ANI-1"}
```

#### c. Verifikasi Akses Sah Pemilik (Ani) dan Admin
| Aktor | Permintaan | Status Aktual | Hasil |
| :--- | :--- | :---: | :--- |
| **Budi** (`PENGGUNA`, non-pemilik) | `PATCH /api/v1/items/FAS-MOD11-ANI-1` | **`404 Not Found`** | Ditolak (RFC 9457 `problem+json`), tidak membocorkan eksistensi item |
| **Ani** (`PENGGUNA`, pemilik) | `PATCH /api/v1/items/FAS-MOD11-ANI-1` | **`200 OK`** | Diizinkan mengubah item miliknya sendiri |
| **Admin** (`ADMIN`) | `PATCH /api/v1/items/FAS-MOD11-ANI-1` | **`200 OK`** | Diizinkan (`cakupan = {}`), nama item dikembalikan ke `"Klinik Praktikum Ani Aktif"` |

### 2.3 Keluaran `npx vitest run tests/api/item-idor.test.ts`
Uji regresi otomatis pada [`tests/api/item-idor.test.ts`](../../tests/api/item-idor.test.ts) dengan mock pada `server-only`, `next/cache`, `@/lib/dal`, `@/lib/db/prisma`, dan `@/lib/audit-log`:

```text
 RUN  v5.1.2 /Users/michaelalex/Michael/File Perkuliahan/VS Code/PAW/Projek Tubes

 ✓ tests/api/item-idor.test.ts (4 tests) 7ms
   ✓ Regresi Anti-IDOR PATCH /api/v1/items/[id] (OWASP A01) (4)
     ✓ menolak permintaan tanpa sesi dengan status 401 dan tidak menyentuh database 3ms
     ✓ menolak PENGGUNA Budi mengubah item milik Ani dengan 404, memfilter pemilikId u-budi, dan mencatat audit akses_ditolak 2ms
     ✓ mengizinkan ADMIN mengubah item milik Ani dengan 200 dan memanggil updateMany tanpa pembatasan pemilikId 1ms
     ✓ mengembalikan 422 bila parameter id tidak valid atau body mengandung properti liar (z.strictObject) 1ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  15:52:28
   Duration  203ms
```

Pemeriksaan statis pasca-perbaikan A01: `npx tsc --noEmit` (`0` errors) dan `npm run lint` (`0` errors, `0` warnings).

---

## 3. Analisis dan Mitigasi Injection (A05)

### 3.1 SQL Injection (`GET /api/v1/items?q=`)

#### a. Kode Rentan Sementara (`lib/layanan/katalog-item.ts`)
Pada tahap reproduksi di [`lib/layanan/katalog-item.ts`](../../lib/layanan/katalog-item.ts) (dipanggil oleh [`app/api/v1/items/route.ts`](../../app/api/v1/items/route.ts)), pencarian sementara memakai interpolasi string langsung pada `prisma.$queryRawUnsafe`:

```typescript
export async function cariItemTersedia(q: string): Promise<ItemKatalogPublik[]> {
  // LAB, RENTAN: interpolasi string langsung pada $queryRawUnsafe (SQL Injection)
  return prisma.$queryRawUnsafe<ItemKatalogPublik[]>(
    `SELECT id, kode_faskes AS "kodeFaskes", nama, tipe, alamat, kota, kontak, status
     FROM faskes
     WHERE status = 'ACTIVE' AND nama ILIKE '%${q}%'
     ORDER BY created_at DESC
     LIMIT 50`
  );
}
```

#### b. Payload Uji & Bukti Sebelum Mitigasi (`docs/bukti/a05-sql-sebelum.txt`)
Perintah uji:
```bash
curl -s -G --data-urlencode "q=%' OR 1=1-- " http://localhost:3000/api/v1/items | tee docs/bukti/a05-sql-sebelum.txt
```

Query SQL yang tereksekusi di PostgreSQL (tercatat pada log server):
```sql
SELECT id, kode_faskes AS "kodeFaskes", nama, tipe, alamat, kota, kontak, status
FROM faskes
WHERE status = 'ACTIVE' AND nama ILIKE '%%' OR 1=1-- %'
ORDER BY created_at DESC
LIMIT 50
```

Keluaran aktual [`docs/bukti/a05-sql-sebelum.txt`](../bukti/a05-sql-sebelum.txt) — item **`FAS-MOD11-ANI-2`** berstatus **`QUARANTINED`** (padanan `tersedia = false`) ikut bocor di urutan pertama bersama 5 item lainnya:
```json
[
  {"id":"FAS-MOD11-ANI-2","kodeFaskes":"FK-MOD11-ANI-02","nama":"Klinik Praktikum Ani Nonaktif","tipe":"Klinik Pratama","alamat":"Jl. Praktikum Keamanan No. 11B, Bandung","kota":"Bandung","kontak":"022-7701102","status":"QUARANTINED"},
  {"id":"FAS-MOD11-ANI-1","kodeFaskes":"FK-MOD11-ANI-01","nama":"Klinik Praktikum Ani Aktif","tipe":"Klinik Pratama","alamat":"<img src=x onerror=\"alert('XSS')\">","kota":"Bandung","kontak":"022-7701101","status":"ACTIVE"},
  ...
]
```

#### c. Kode Perbaikan (Query Builder Prisma + Validasi Zod)
Perbaikan mengganti `$queryRawUnsafe` menjadi `prisma.faskes.findMany` terparameterisasi (`status: "ACTIVE"`, `nama: { contains: q, mode: "insensitive" }`, `take: 50`) serta validasi `q` dengan `z.string().trim().max(50)` pada Route Handler `GET /api/v1/items`:

```typescript
// Validasi query pada app/api/v1/items/route.ts
const SkemaCariItem = z.string().trim().max(50, {
  message: "Kata kunci pencarian maksimal 50 karakter.",
});

// Query aman pada lib/layanan/katalog-item.ts
export async function cariItemTersedia(q: string): Promise<ItemKatalogPublik[]> {
  return prisma.faskes.findMany({
    where: {
      status: "ACTIVE",
      ...(q ? { nama: { contains: q, mode: "insensitive" } } : {}),
    },
    select: {
      id: true,
      kodeFaskes: true,
      nama: true,
      tipe: true,
      alamat: true,
      kota: true,
      kontak: true,
      status: true,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
```

#### d. Bukti Sesudah Mitigasi (`docs/bukti/a05-sql-sesudah.txt`)
```text
$ curl -s -G --data-urlencode "q=%' OR 1=1-- " http://localhost:3000/api/v1/items | tee docs/bukti/a05-sql-sesudah.txt
[]
```
Payload `%' OR 1=1-- ` diperlakukan sebagai string pencarian harfiah oleh *parameterized query* Prisma (`contains: q, mode: "insensitive"`), sehingga mengembalikan array kosong `[]` tanpa membocorkan item `FAS-MOD11-ANI-2` (`QUARANTINED`) maupun baris lain.

#### e. Perbandingan `$queryRaw` (Tagged Template) vs `$queryRawUnsafe` (Template Literal)
| Aspek | `prisma.$queryRaw` (Tagged Template) | `prisma.$queryRawUnsafe` (Template Literal) |
| :--- | :--- | :--- |
| Mekanisme pengiriman | Prisma memisahkan struktur SQL dari nilai variabel lalu mengirim *parameterized query* (`$1`, `$2`). | JavaScript melakukan interpolasi string sebelum dikirim ke Prisma; seluruh string dieksekusi sebagai SQL utuh. |
| Pemisahan kode vs data | Tegas terpisah; nilai masukan selalu diperlakukan sebagai data literal. | Tercampur; tanda kutip (`'`), operator (`OR`), dan komentar (`--`) mengubah struktur `WHERE`. |
| Dampak payload `%' OR 1=1-- ` | Dicari sebagai teks harfiah → `[]` (0 baris bocor). | Memotong filter `status = 'ACTIVE'` sehingga baris `QUARANTINED` ikut terbaca. |

### 3.2 Stored XSS (`GET /katalog/[id]`)

- **Target**: Halaman detail [`app/katalog/[id]/page.tsx`](../../app/katalog/%5Bid%5D/page.tsx) untuk item milik Ani **`FAS-MOD11-ANI-1`**.
- **Payload tersimpan pada kolom `alamat`**: `<img src=x onerror="alert('XSS')">`.
- **Kode rentan sementara**: `<div dangerouslySetInnerHTML={{ __html: item.alamat }} />` (`// LAB, RENTAN`).
- **Kode perbaikan**: Menghapus `dangerouslySetInnerHTML` dan merender teks standar React `<p className="text-sm text-slate-700 leading-relaxed">{item.alamat}</p>` sehingga React melakukan *HTML escaping* otomatis.

#### a. Tangkapan Layar Sebelum Mitigasi (Dialog `alert` Muncul)
![Bukti XSS Sebelum Mitigasi](../bukti/a05-xss-sebelum.png)

#### b. Tangkapan Layar Sesudah Mitigasi (Payload Tampil sebagai Teks Biasa)
![Bukti XSS Sesudah Mitigasi](../bukti/a05-xss-sesudah.png)

#### c. Verifikasi Sapu Bersih Kode Rentan (`git grep` & `grep`)
```text
$ git --no-pager grep -n "dangerouslySetInnerHTML\|queryRawUnsafe" -- app/ lib/ features/ components/ prisma/
(keluaran kosong — exit code 1, 0 kecocokan)

$ grep -rnE "dangerouslySetInnerHTML|queryRawUnsafe" app/ lib/ features/ components/ prisma/
(keluaran kosong — exit code 1, 0 kecocokan di seluruh berkas sumber tracked maupun untracked)
```

---

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

### 4.1 Header Keamanan HTTP & Isi CSP (`next.config.ts`)
Aplikasi **JagaMedis** sudah mendefinisikan 6 header pertahanan pada [`next.config.ts`](../../next.config.ts) yang diterapkan ke seluruh rute (`source: "/(.*)"`):

| Header HTTP | Nilai Aktif di [`next.config.ts`](../../next.config.ts) | Alasan Keamanan |
| :--- | :--- | :--- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` | Membatasi asal sumber daya hanya ke domain sendiri (`'self'`), mematikan plugin (`object-src 'none'`), mencegah *base-tag hijacking* (`base-uri 'self'`), mengunci tujuan formulir (`form-action 'self'`), dan melarang embedding iframe (`frame-ancestors 'none'`). Catatan: `'unsafe-inline'`/`'unsafe-eval'` masih dipakai sementara untuk kompatibilitas HMR Next.js dev & gaya inline, dan dicatat sebagai risiko residual untuk diperketat dengan *nonce* di produksi. |
| `X-Frame-Options` | `DENY` | Pertahanan lapis kedua anti-*clickjacking* bagi peramban lama. |
| `X-Content-Type-Options` | `nosniff` | Mencegah *MIME-type sniffing* oleh peramban. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Mencegah kebocoran path sensitif/parameter URL ke asal lintas domain. |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=()` | Membatasi API perangkat hanya untuk kamera di domain sendiri (kebutuhan unggah e-KYC) dan menonaktifkan mikrofon serta geolokasi. |
| `X-DNS-Prefetch-Control` | `off` | Mencegah kebocoran informasi melalui resolusi DNS proaktif. |

#### Keluaran `cek-header.mjs` (Sebelum & Sesudah)
Skrip pemeriksa dijalankan dari [`scripts/cek-header.mjs`](../../scripts/cek-header.mjs):

- **Sebelum (`docs/bukti/a02-header-sebelum.txt`)** — 6/6 header wajib aktif, namun header fingerprint `x-powered-by: Next.js` masih bocor:
  ```text
  Target : http://localhost:3000
  Status : 200 OK
  --- Header Keamanan Wajib ---
  [ADA]       content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  [ADA]       x-frame-options: DENY
  [ADA]       x-content-type-options: nosniff
  [ADA]       referrer-policy: strict-origin-when-cross-origin
  [ADA]       permissions-policy: camera=(self), microphone=(), geolocation=()
  [ADA]       x-dns-prefetch-control: off
  --- Header Kebocoran Fingerprint ---
  [BOCOR]     x-powered-by: Next.js
  --- Catatan TLS / HSTS ---
  [INFO]      strict-transport-security: tidak aktif pada HTTP localhost (wajib aktif di reverse proxy HTTPS produksi)
  --- Ringkasan ---
  Header wajib terpasang : 6/6
  Header fingerprint     : 1 bocor
  ```
- **Sesudah penambahan `poweredByHeader: false` di [`next.config.ts`](../../next.config.ts)** ([`docs/bukti/a02-header-sesudah.txt`](../bukti/a02-header-sesudah.txt)) — 6/6 header wajib aktif dan `x-powered-by` bersih:
  ```text
  Target : http://localhost:3000
  Status : 200 OK
  --- Header Keamanan Wajib ---
  [ADA]       content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  [ADA]       x-frame-options: DENY
  [ADA]       x-content-type-options: nosniff
  [ADA]       referrer-policy: strict-origin-when-cross-origin
  [ADA]       permissions-policy: camera=(self), microphone=(), geolocation=()
  [ADA]       x-dns-prefetch-control: off
  --- Header Kebocoran Fingerprint ---
  [BERSIH]    x-powered-by: (tidak dikirim)
  --- Catatan TLS / HSTS ---
  [INFO]      strict-transport-security: tidak aktif pada HTTP localhost (wajib aktif di reverse proxy HTTPS produksi)
  --- Ringkasan ---
  Header wajib terpasang : 6/6
  Header fingerprint     : BERSIH
  ```

### 4.2 Pemeriksaan Secrets & Audit Rantai Pasok (`npm audit` — A03)
- **Pengelolaan rahasia di repositori**: [`.gitignore`](../../.gitignore) mengecualikan `.env`, `.env*.local`, `.env.test`, dan `.lab/`, sementara [`.env.example`](../../.env.example) hanya berisi nama variabel tanpa nilai rahasia.
- **Pinning dependensi transitif di [`package.json`](../../package.json)**: Bagian `overrides` mengunci `cross-spawn@^7.1.0`, `effect@^3.22.1`, dan `sharp@^0.35.5` untuk memitigasi CVE transitif.

#### a. Hasil Pemeriksaan Secrets (Pohon Kerja Git Terlacak)
Perintah: `git --no-pager grep -nE "(BETTER_AUTH_SECRET|POSTGRES_PASSWORD|DATABASE_URL|sk_|ghp_|-----BEGIN)" -- ':!.env*'`

- **Hasil aktual**: **0 rahasia produksi bocor** — tidak ditemukan nilai `BETTER_AUTH_SECRET`, kunci privat `-----BEGIN`, token `sk_`/`ghp_`, maupun kredensial produksi pada berkas terlacak Git. Seluruh kecocokan hanyalah pembacaan variabel lingkungan (`process.env.DATABASE_URL`, `${POSTGRES_PASSWORD:?}` di `docker-compose.yml`), dokumentasi, dan pengecekan `produk_test` pada suite pengujian.
- **Catatan minor**: Terdapat fallback URL PostgreSQL lokal (`postgresql://postgres:postgres@localhost:5432/resilio_health`) pada [`prisma.config.ts`](../../prisma.config.ts), [`lib/db/prisma-client.ts`](../../lib/db/prisma-client.ts), dan [`prisma/jadikan-admin.ts`](../../prisma/jadikan-admin.ts) khusus pengembangan localhost.

#### b. Keluaran `npm audit` & Triase Temuan (`docs/bukti/a03-audit-sebelum.txt`)
```text
$ npm audit | tee docs/bukti/a03-audit-sebelum.txt
found 0 vulnerabilities
```
- **Triase**: Seluruh paket produksi maupun devDependency pada `package-lock.json` berada pada status **`0 vulnerabilities`** (didukung `overrides` untuk `cross-spawn@^7.1.0`, `effect@^3.22.1`, dan `sharp@^0.35.5`), sehingga tidak ada kerentanan terbuka yang memerlukan patch tambahan saat ini.

---

## 5. Autentikasi dan Log (A07, A09)

### 5.1 Pembatasan Laju Percobaan Login (A07)
- **Kontrol eksisting pada kode sumber**:
  - [`lib/auth.ts`](../../lib/auth.ts): Better Auth `1.7.30` memakai hashing `bcryptjs` (`$2b$10$`), `minPasswordLength: 8`, `maxPasswordLength: 128`, TTL sesi 4 jam (`14400s`), `HttpOnly`, `SameSite=Lax`, serta `input: false` pada `role` dan `status`.
  - [`lib/auth/rateLimit.ts`](../../lib/auth/rateLimit.ts): *Sliding-window rate limiter* in-memory (`DEFAULT_MAX_ATTEMPTS = 10` per `60_000 ms`), pesan gagal seragam `UNIFORM_LOGIN_ERROR`, serta `DUMMY_BCRYPT_HASH` untuk mencegah *timing-based account enumeration* (`CWE-204`).
- **Uji 8 percobaan login gagal berturut-turut (`POST /api/auth/sign-in/email`)**:
  - **Sebelum pembatasan laju pada Route Handler Better Auth** ([`docs/bukti/a07-login-sebelum.txt`](../bukti/a07-login-sebelum.txt)): seluruh 8 percobaan berturut-turut tetap diproses ke database (`401` semua, tanpa `429`):
    ```text
    Percobaan 1: 401
    Percobaan 2: 401
    Percobaan 3: 401
    Percobaan 4: 401
    Percobaan 5: 401
    Percobaan 6: 401
    Percobaan 7: 401
    Percobaan 8: 401
    ```
  - **Sesudah mitigasi pada [`app/api/auth/[...all]/route.ts`](../../app/api/auth/%5B...all%5D/route.ts)** ([`docs/bukti/a07-login-sesudah.txt`](../bukti/a07-login-sesudah.txt)) — `checkRateLimit` 5 percobaan/menit per IP memblokir percobaan ke-6 s.d. ke-8 dengan `429 Too Many Requests` + `Retry-After` (waktu respons turun dari ~55ms bcrypt menjadi 1,5ms tanpa menyentuh database):
    ```text
    Percobaan 1: 401
    Percobaan 2: 401
    Percobaan 3: 401
    Percobaan 4: 401
    Percobaan 5: 401
    Percobaan 6: 429
    Percobaan 7: 429
    Percobaan 8: 429
    ```

### 5.2 Log Kejadian Keamanan (`login_gagal` & `akses_ditolak`) & Batas Data Log (A09)

Helper [`catatKejadian()`](../../lib/audit-log.ts) menghasilkan log JSON satu baris dengan penyensoran otomatis terhadap kunci sensitif (`/(password|sandi|token|cookie|secret|authorization|key)/i`).

#### a. Contoh Baris Log Aktual (`login_gagal`, `batas_laju_terlampaui`, & `akses_ditolak`)
Log aktual dari terminal server `next dev` saat pengujian A07 (tanpa kata sandi, token, maupun cookie):
```json
{"waktu":"2026-12-15T09:11:31.218Z","level":"WARN","jenis":"login_gagal","ip":"::1","rute":"POST /api/auth/sign-in/email","status":401}
{"waktu":"2026-12-15T09:11:31.485Z","level":"WARN","jenis":"batas_laju_terlampaui","ip":"::1","rute":"POST /api/auth/sign-in/email","retryAfterSeconds":60}
```

Log `akses_ditolak` saat percobaan IDOR `PATCH /api/v1/items/FAS-MOD11-ANI-1` oleh Budi (`HTTP 404`, kueri Prisma memfilter `WHERE ("public"."faskes"."id" = $2 AND "public"."faskes"."pemilik_id" = $3)`):
```json
{"waktu":"2026-12-15T09:20:51.716Z","level":"WARN","jenis":"akses_ditolak","userId":"w5bDKN8ga0bWHQo2ZPUik1JbNUfkKPor","itemId":"FAS-MOD11-ANI-1","rute":"PATCH /api/v1/items/[id]"}
```

#### b. Daftar Data yang Boleh dan Sengaja Tidak Dicatat
Selaras dengan OWASP Logging Cheat Sheet, UU PDP No. 27/2022, dan arsitektur Zero-Knowledge JagaMedis:

| Kategori | Data yang **BOLEH** Dicatat | Data yang **SENGAJA TIDAK DICATAT** |
| :--- | :--- | :--- |
| **Identitas & Waktu** | `waktu` (ISO-8601 UTC), `actorId`/`userId` internal (atau `null` bila anonim), `actorRole` | NIK 16-digit utuh, nama berkas KTP/selfie e-KYC, atau dokumen STR/SIP utuh |
| **Kredensial & Rahasia** | Jenis kejadian (`akses_ditolak`, `login_gagal`, `IDOR_BLOCKED`), kode status HTTP (`401`/`403`/`404`/`429`) | Kata sandi (*plaintext* maupun `passwordHash`), cookie `better-auth.session_token`, `Authorization`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, OTP/TOTP, PIN 6-digit (`consentPin`) |
| **Kriptografi & Data Klinis** | ID sumber daya & rute (`PATCH /api/v1/items/[id]`, `FAS-MOD11-ANI-1`), `severity` (`INFO`/`WARN`/`CRITICAL`) | `encryptionKeyHex` pasien, kunci turunan HKDF (`encKey`/`macKey`), isi *plaintext* SOAP/diagnosis/resep, citra medis biner |
| **Jaringan & Input** | Alamat IP klien, ringkasan `userAgent` | Body request mentah atau header mentah berkarakter kontrol `\r`/`\n` (pencegahan *Log Injection*) |

---

## 6. Ringkasan Risiko

### 6.1 Pemetaan Risiko OWASP Top 10:2025 & Tautan Dokumen Keamanan
Tabel ringkasan risiko minimal 6 kategori OWASP Top 10:2025, kebijakan keamanan, dan register risiko proyek terdokumentasi pada:
- [`docs/keamanan.md`](../keamanan.md) *(tabel ringkasan risiko 6 kategori OWASP Top 10:2025 & risiko residual — Modul 11)*
- [`docs/KKS/security/keamanan.md`](../KKS/security/keamanan.md) *(kebijakan keamanan, matriks akses 4-role + Modul 10, dan kontrol OWASP)*
- [`docs/KKS/security/risk-register.md`](../KKS/security/risk-register.md) *(register risiko proyek `RSK-01`–`RSK-05`)*

| No | Kategori OWASP Top 10:2025 | Titik Masuk JagaMedis | Status Praktikum Modul 11 | Kontrol Mitigasi Utama |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **A01:2025 — Broken Access Control** | `PATCH/DELETE /api/v1/items/[id]`, `GET /api/v1/pengguna`, Server Actions `buatItem`/`hapusItem` | **Selesai & Terverifikasi** (`200` → `404`, Vitest 4/4 lulus) | `ambilSesi()` + `cakupan` (`pemilikId`) pada `updateMany`/`deleteMany`, `z.strictObject` (`422`), `catatKejadian("akses_ditolak")`. |
| 2 | **A02:2025 — Security Misconfiguration** | [`next.config.ts`](../../next.config.ts), [`lib/auth.ts`](../../lib/auth.ts), `.gitignore`, RFC 9457 error handler | **Selesai & Terverifikasi** (`cek-header.mjs` 6/6, `x-powered-by` bersih) | 6 header keamanan HTTP aktif, `poweredByHeader: false`, cookie `HttpOnly` + `SameSite=Lax`, respons error terstruktur tanpa stack trace. |
| 3 | **A03:2025 — Software Supply Chain Failures** | [`package.json`](../../package.json), `package-lock.json`, [`Dockerfile`](../../Dockerfile) | **Selesai & Terverifikasi** (`npm audit`: `0 vulnerabilities`, secrets bersih) | Pinning `overrides` (`cross-spawn`, `effect`, `sharp`) dan pemindaian dependensi berkala. |
| 4 | **A05:2025 — Injection (SQLi & Stored XSS)** | `GET /api/v1/items?q=`, `GET /api/v1/faskes?q=`, `GET /katalog/[id]` | **Selesai & Terverifikasi** (SQLi → `[]`, XSS tampil teks polos, `git grep` 0 sisa) | Query builder Prisma `findMany` + Zod `max(50)`; penghapusan `dangerouslySetInnerHTML` menjadi React JSX `{item.alamat}`. |
| 5 | **A07:2025 — Authentication Failures** | `/api/auth/[...all]`, `/api/v1/auth/session`, [`lib/auth/rateLimit.ts`](../../lib/auth/rateLimit.ts) | **Selesai & Terverifikasi** (8x login: `401`×8 → `401`×5 + `429`×3) | Bcrypt `$2b$10$`, `input: false` pada `role`/`status`, pesan gagal seragam, dan *sliding-window rate limit* 5x/menit (`429` + `Retry-After`). |
| 6 | **A09:2025 — Security Logging & Alerting Failures** | [`lib/audit-log.ts`](../../lib/audit-log.ts), `security_audit_logs` | **Selesai & Terverifikasi** (log JSON `login_gagal`, `batas_laju_terlampaui`, `akses_ditolak`) | Log JSON terstruktur dengan penyensoran otomatis kunci sensitif dan pemisahan data medis (Zero-Knowledge). |

### 6.2 Risiko yang Belum Ditutup (Risiko Residual)
1. **Direktif CSP `'unsafe-inline'` dan `'unsafe-eval'` pada `script-src`** ([`next.config.ts`](../../next.config.ts)): Masih diizinkan untuk kebutuhan runtime pengembangan Next.js; perlu migrasi ke CSP berbasis *nonce* per-permintaan untuk produksi.
2. **Penyimpanan `patients.encryption_key_hex` di Basis Data (`RSK-02` / `THR-09`)**: Kunci enkripsi pasien masih diambil ke memori JS peramban yang terotorisasi; penutupan penuh direncanakan pada Tahap C (`P-10`: `CryptoKey` `extractable: false`, *key zeroization*, dan *passphrase-based key wrapping* `PBKDF2`/`Argon2id`).
3. **Rate Limiter In-Memory (`lib/auth/rateLimit.ts`)**: Penyimpanan hitungan percobaan login berbasis `Map` per proses Node.js tidak terbagi lintas replika dan ter-reset saat restart; untuk produksi multi-instance diperlukan penyimpanan terpusat (mis. Redis) atau pembatasan di *reverse proxy*.
4. **MFA / Verifikasi Dua Faktor (`P-08b`)**: Akun klinis (`nakes`, `staf`, `admin`) belum mewajibkan TOTP (`RFC 6238`) atau Email OTP; dijadwalkan pada roadmap Tahap B (`v0.4`).
5. **Kepatuhan HTTPS & Cookie `Secure` di Lingkungan Lokal**: Pengujian berlangsung pada `http://localhost:3000`, sehingga flag `Secure` dan header `Strict-Transport-Security` (HSTS) baru aktif penuh setelah deployment di balik TLS 1.3 (reverse proxy/produksi).

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Google Antigravity (Gemini Models).
- **Perintah utama yang digunakan**:
  1. Persiapan lingkungan Modul 11: pembuatan branch `praktikum/modul-11` dari `main`, pembuatan direktori `docs/bukti/` & `.lab/`, pembaruan `.gitignore`, pengecekan versi `node`/`next`/`better-auth`/`@prisma/client`, pendaftaran 3 akun sintetis (`ani@contoh.test`, `budi@contoh.test`, `admin@contoh.test`), promosi `Admin` via `prisma/jadikan-admin.ts`, dan penyiapan 2 item milik Ani (`FAS-MOD11-ANI-1` & `FAS-MOD11-ANI-2`).
  2. Siklus audit & mitigasi A01: pembuatan versi rentan sementara `PATCH /api/v1/items/[id]`, penerapan mitigasi (`PatchItemIdSchema`, `z.strictObject`, `cakupan` + `updateMany`, `catatKejadian` pada [`lib/audit-log.ts`](../../lib/audit-log.ts)), dan pembuatan uji regresi [`tests/api/item-idor.test.ts`](../../tests/api/item-idor.test.ts).
  3. Siklus audit & mitigasi A05, A02, A03, A07, dan A09: reproduksi & mitigasi SQLi ([`lib/layanan/katalog-item.ts`](../../lib/layanan/katalog-item.ts), [`app/api/v1/items/route.ts`](../../app/api/v1/items/route.ts)), reproduksi & mitigasi Stored XSS ([`app/katalog/[id]/page.tsx`](../../app/katalog/%5Bid%5D/page.tsx)), skrip [`scripts/cek-header.mjs`](../../scripts/cek-header.mjs) & `poweredByHeader: false` di [`next.config.ts`](../../next.config.ts), pembatasan laju 5x/menit + logging di [`app/api/auth/[...all]/route.ts`](../../app/api/auth/%5B...all%5D/route.ts), serta penyusunan [`docs/keamanan.md`](../keamanan.md) dan dokumen teknis ini.
- **Bagian yang digunakan**: Struktur perbaikan Route Handler & Zod v4 `z.strictObject`, helper `catatKejadian`, unit test Vitest anti-IDOR, skrip `cek-header.mjs`, mitigasi SQLi/XSS/rate-limit, serta penyelarasan dokumen teknis ini dengan Tugas Pendahuluan Modul 11.
- **Cara memverifikasi**:
  1. Pemeriksaan versi & lingkungan nyata di terminal (`node -v`, versi paket di `node_modules`, `git check-ignore -v .lab/`).
  2. Eksekusi langsung `curl` dan `node scripts/cek-header.mjs` di terminal lokal terhadap `http://localhost:3000`: bukti A01 ([`a01-sebelum.txt`](../bukti/a01-sebelum.txt) `200` → [`a01-sesudah.txt`](../bukti/a01-sesudah.txt) `404`, Ani & Admin `200`), bukti A05 SQLi ([`a05-sql-sebelum.txt`](../bukti/a05-sql-sebelum.txt) bocor `QUARANTINED` → [`a05-sql-sesudah.txt`](../bukti/a05-sql-sesudah.txt) `[]`), bukti A02 ([`a02-header-sebelum.txt`](../bukti/a02-header-sebelum.txt) `x-powered-by` bocor → [`a02-header-sesudah.txt`](../bukti/a02-header-sesudah.txt) `6/6` & `BERSIH`), bukti A03 (`git grep` secrets & [`a03-audit-sebelum.txt`](../bukti/a03-audit-sebelum.txt) `0 vulnerabilities`), bukti A07 ([`a07-login-sebelum.txt`](../bukti/a07-login-sebelum.txt) 8×`401` → [`a07-login-sesudah.txt`](../bukti/a07-login-sesudah.txt) 5×`401` + 3×`429`), dan sampel log JSON aktual A09 (`login_gagal`, `batas_laju_terlampaui`, `akses_ditolak`).
  3. Eksekusi uji otomatis `npx vitest run tests/api/item-idor.test.ts` (`4/4` lulus), `npx tsc --noEmit` (`0` error), `npm run lint` (`0` error/warning), serta sapu bersih `grep` (`0` kemunculan `dangerouslySetInnerHTML`/`queryRawUnsafe`).
  4. Tangkapan layar peramban nyata untuk Stored XSS sebelum ([`a05-xss-sebelum.png`](../bukti/a05-xss-sebelum.png)) dan sesudah mitigasi (`a05-xss-sesudah.png`).
