# Catatan Deployment HTTPS Publik (`v1.0` — `D1`: Vercel Free + Neon Postgres)

> **Metadata Deployment (PAW F5 & `KEP-01` / `KEP-07`)**
> - **Produk**: JagaMedis `v1.0`
> - **Arsitektur Deploy**: **1 Dashboard Vercel (`vercel.com`)** + **Vercel Storage Neon PostgreSQL 17** (`?sslmode=require`)
> - **Profil Keamanan (`KEP-07` Opsi P1)**: `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` (tombol demo mati di UI & diblokir server dengan log SIEM `WARN`), bootstrap database bersih via `prisma/seed-prod.ts` tanpa akun demo *hardcode*.
> - **URL Publik HTTPS**: `[ISI URL LIVE VERCEL, mis. https://jagamedis.vercel.app]`
> - **Tanggal Deploy & Verifikasi**: `[ISI TANGGAL & JAM WIB]`

---

## 1. Langkah Deployment 1-Dashboard di Vercel (`5–10 Menit`)

### Langkah 1 — Import Repositori di `vercel.com`
1. Masuk ke `https://vercel.com` menggunakan akun GitHub (`Axcelion017`).
2. Klik **Add New... -> Project**, pilih repositori `Tugas-Besar-CS5-PAW-Kripto-Keamanan-Siber`.
3. Pilih branch produksi (`main` atau `final-project/v1.0` selama pengujian pra-rilis).
4. `vercel.json` otomatis mengatur *Build Command* ke `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build`).

### Langkah 2 — Tambahkan Database PostgreSQL Neon Langsung dari Tab Storage Vercel
1. Di proyek Vercel yang baru dibuat, buka tab **Storage -> Create Database -> Neon (Serverless Postgres)** (pilih paket **Free**, region terdekat mis. `Singapore / ap-southeast-1`).
2. Klik **Connect to Project** — Vercel otomatis menyuntikkan `DATABASE_URL` (berenkripsi SSL) ke Environment Variables proyek Anda.

### Langkah 3 — Atur Environment Variables Wajib (Settings -> Environment Variables)

Bangkitkan dua rahasia acak kuat terlebih dahulu di terminal lokal Anda:
```bash
openssl rand -hex 32   # Salin sebagai BETTER_AUTH_SECRET
openssl rand -hex 32   # Salin sebagai SIGNING_KEY_WRAP_SECRET
```

| Variabel | Nilai pada Vercel (Production) | Catatan Keamanan |
| :--- | :--- | :--- |
| `DATABASE_URL` | *(terisi otomatis dari Neon Storage)* | Koneksi PostgreSQL 17 ber-SSL (`?sslmode=require`) |
| `BETTER_AUTH_SECRET` | `<hasil openssl rand -hex 32 #1>` | Rahasia penandatangan sesi HMAC Better Auth |
| `BETTER_AUTH_URL` | `https://<nama-proyek>.vercel.app` | Origin HTTPS utama (cocok otomatis dengan `lib/auth.ts`) |
| `SIGNING_KEY_WRAP_SECRET` | `<hasil openssl rand -hex 32 #2>` | KEK 256-bit untuk membungkus kunci privat Ed25519 |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | `false` | Mematikan tombol demo UI & memblokir `demoLoginByRoleServerAction` di server |
| `CUACA_API_URL` | `https://api.open-meteo.com/v1/forecast` | Layanan eksternal Open-Meteo server-only |

Klik **Redeploy** setelah seluruh variabel disimpan agar `prisma migrate deploy` mengeksekusi seluruh 8 migrasi ke Neon PostgreSQL.

### Langkah 4 — Bootstrap Database Produksi Bersih (`KEP-07` Opsi P1)
Salin `DATABASE_URL` dari tab **Storage -> Neon -> .env.local** di Vercel, lalu jalankan **1 kali** dari terminal laptop Anda:

- **Mode 100% Bersih (Hanya Admin + 4 Master Faskes awal)**:
```bash
DATABASE_URL="<NEON_DATABASE_URL>" \
SIGNING_KEY_WRAP_SECRET="<KEK_VERCEL_ANDA>" \
ADMIN_BOOTSTRAP_EMAIL="admin@jagamedis.local" \
ADMIN_BOOTSTRAP_PASSWORD="<PASSWORD_KUAT_MIN_12_KARAKTER>" \
npm run db:seed:prod
```

- **Mode dengan 3 Akun Uji Sintetis untuk Penilaian Dosen & SUS (`pasien_uji`, `nakes_uji`, `staf_uji`)**:
```bash
DATABASE_URL="<NEON_DATABASE_URL>" \
SIGNING_KEY_WRAP_SECRET="<KEK_VERCEL_ANDA>" \
ADMIN_BOOTSTRAP_EMAIL="admin@jagamedis.local" \
ADMIN_BOOTSTRAP_PASSWORD="<PASSWORD_KUAT_MIN_12_KARAKTER>" \
SEED_UAT_ACCOUNTS=true \
UAT_TEST_PASSWORD="<PASSWORD_UAT_KUAT_MIN_12_KARAKTER>" \
npm run db:seed:prod
```

---

## 2. Verifikasi Deployment Live (Tempel Hasil Nyata di Bawah)

Jalankan dua perintah berikut dari terminal lokal (dan pastikan dapat dibuka dari jaringan berbeda, mis. hotspot seluler):

```bash
node scripts/smoke-test.mjs https://<nama-proyek>.vercel.app
node scripts/cek-header.mjs https://<nama-proyek>.vercel.app
```

### 2.1 Keluaran `scripts/smoke-test.mjs`
```text
[TEMPEL KELUARAN NYATA node scripts/smoke-test.mjs https://<nama-proyek>.vercel.app]
```

### 2.2 Keluaran `scripts/cek-header.mjs`
```text
[TEMPEL KELUARAN NYATA node scripts/cek-header.mjs https://<nama-proyek>.vercel.app]
```

### 2.3 Verifikasi Akses Publik & Monitoring Uptime
- [ ] Diakses dari perangkat/jaringan berbeda (mis. data seluler) -> halaman `/`, `/login`, & `/pasien/faskes` terbuka via HTTPS TLS 1.3 tanpa peringatan sertifikat.
- [ ] Mode demo tidak tampil di `/` & `/login` (`NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false`).
- [ ] Login berhasil menggunakan akun hasil bootstrap `seed-prod.ts` (bukan akun demo lama).
- [ ] *(Opsional)* Endpoint `https://<nama-proyek>.vercel.app/api/health` terdaftar di **UptimeRobot** / **Vercel Runtime Logs** aktif.
