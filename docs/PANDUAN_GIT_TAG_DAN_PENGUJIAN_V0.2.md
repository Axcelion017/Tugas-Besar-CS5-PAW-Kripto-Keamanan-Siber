# Panduan Pengujian Mandiri & Git Tag `v0.2` — JagaMedis (`v0.3.6`)

Dokumen ini merupakan panduan eksekusi **pengujian riil oleh pengguna** (tanpa hasil pengujian fiktif) serta **panduan step-by-step Git commit & tag `v0.2`** sesuai ketentuan mata kuliah **PAW** dan **Kriptografi**.

---

## Bagian 1 — Checklist Pengujian Mandiri (Jalankan di Terminal & Browser Lokal)

### 1.1 Migrasi Basis Data PostgreSQL (`referrals` — 18 Model & 16 Enum) & Seeding
Pastikan PostgreSQL 17 lokal aktif pada `localhost:5432`, lalu jalankan:

```bash
npx prisma validate
npx prisma migrate deploy
npx prisma generate
npx prisma db seed
```

Jika menjalankan suite uji database terpisah (`.env.test` / `resilio_health_test`), siapkan juga migrasi DB test:
```bash
npm run db:test
```

### 1.2 Analisis Statis, TypeScript, OpenAPI Lint, Build & Full Vitest Suite (16 Berkas)
```bash
npm run lint
npx tsc --noEmit
npx vitest run
npx @redocly/cli lint docs/api/openapi.yaml
npm run build
./scripts/verify-hardening.sh
```

Kriteria lulus:
- `npm run lint`: `0` error, `0` warning.
- `npx tsc --noEmit`: exit code `0`.
- `npx vitest run`: seluruh **16 berkas uji** (unit + mocked + integrasi PostgreSQL) lulus `100%`.
- `npx @redocly/cli lint docs/api/openapi.yaml`: `0` error (`MISSING_REFS: []`, `UNUSED_COMPONENTS: []`).
- `npm run build`: seluruh halaman & 37 Route Handlers terkompilasi bersih.
- `./scripts/verify-hardening.sh`: 5/5 pilar lulus.

### 1.3 Verifikasi Umpan Balik PAW Tugas 1 — Audit Ulang Lighthouse Accessibility (`/login`)
1. Jalankan server produksi lokal (atau dev server):
   ```bash
   npm run dev
   ```
2. Buka Google Chrome dalam **Incognito Window** (agar ekstensi tidak memengaruhi skor) menuju `http://localhost:3000/login`.
3. Buka **Chrome DevTools (`F12` / `Cmd+Option+I`) -> Tab Lighthouse**:
   - **Mode**: `Navigation (Default)`
   - **Device**: Uji pada `Mobile` dan `Desktop`
   - **Categories**: Centang minimal `Accessibility`
4. Klik **Analyze page load** dan pastikan:
   - Skor **Accessibility >= 85** (target enterprise >= 95).
   - Pemeriksaan *"Form elements have associated labels"* (`htmlFor` -> `id` pada kolom `login-identifier` & `login-password`) dan *"Document has a main landmark"* (`<main id="main-content">`) berstatus **PASS**.
5. Catat kondisi pengujian wajib sesuai rubrik PAW Tugas 1:
   - Mode pengujian (`Navigation`), perangkat yang diemulasikan (`Mobile` / `Desktop`), versi Chrome (`chrome://version`), halaman yang diuji (`/login`), serta simpan tangkapan layar laporan Lighthouse ke repositori bila dilampirkan.

### 1.4 Verifikasi Umpan Balik PAW Tugas 2 — Validasi Server Zod pada Perubahan Jadwal & API v1 (`curl`)
Jalankan server lokal (`npm run dev`), lalu uji langsung di terminal:

```bash
# 1. Verifikasi OpenAPI 3.1 JSON dinamis (B-10)
curl -i http://localhost:3000/api/v1/openapi.json | head -n 20

# 2. Login sesi pasien via REST API v1 (B-01) dan simpan cookie lokal
curl -i -c /tmp/jm_pasien.cookie -X POST http://localhost:3000/api/v1/auth/session \
  -H "Content-Type: application/json" \
  -d '{"identifier":"budi","password":"password123"}'

# 3. Uji penolakan Zod di server untuk perubahan jadwal tanggal lampau & jam di luar 07:00-21:00 (harus HTTP 422 RFC 9457)
curl -i -b /tmp/jm_pasien.cookie -X PATCH http://localhost:3000/api/v1/appointments/APT-2026-001 \
  -H "Content-Type: application/json" \
  -d '{"tanggal":"2020-01-01","jam":"23:45"}'

# 4. Uji immutability rekam medis (harus HTTP 405 Method Not Allowed + Allow: GET)
curl -i -b /tmp/jm_pasien.cookie -X DELETE http://localhost:3000/api/v1/medical-records/REC-2026-001

# 5. Uji daftar rujukan lintas faskes 100% PostgreSQL (B-04)
curl -i -b /tmp/jm_pasien.cookie http://localhost:3000/api/v1/referrals

# 6. Bersihkan cookie sementara
rm -f /tmp/jm_pasien.cookie
```

### 1.5 Verifikasi Umpan Balik Kriptografi Tugas 1 & Tugas 2
```bash
npx vitest run tests/crypto.test.ts
```
Pastikan seluruh **11 skenario** lulus, termasuk:
- Skenario 9: Validasi input heksadesimal ketat (*Fail-Closed* menolak non-hex, whitespace, prefiks `0x`, panjang ganjil/salah).
- Skenario 10: Verifikasi HMAC terbukti memanggil `crypto.subtle.verify("HMAC", ...)` (*constant-time*).
- Skenario 11: Pemisahan kunci HKDF konsisten — ciphertext yang memakai master key mentah ditolak tanpa fallback `legacy-aes`.

### 1.6 (Opsional) Rebuild Docker Image & Migrasi Container DB
Jika Anda ingin menjalankan atau mendemokan versi terbaru melalui Docker Compose:
```bash
# 1. Build ulang citra dengan postcss.config.mjs & .dockerignore baru
docker build -t jagamedis:sec-0.2 .

# 2. Jalankan ulang stack 3 container non-root
docker compose up -d --build

# 3. Jalankan migrasi tabel baru 'referrals' (dan seed bila diperlukan) pada DB container
#    (Jika container db memakai volume pgdata_secure dari versi sebelumnya)
docker compose exec app node node_modules/prisma/build/index.js migrate deploy
```

---

## Bagian 2 — Panduan Step-by-Step Git Commit & Tag `v0.2` (Panduan Saja)

> **PERINGATAN KETENTUAN AKADEMIK**:
> Rubrik PAW dan Kriptografi menyatakan *"Tag tidak dipindahkan setelah tenggat; yang dinilai adalah commit yang ditunjuk tag."*
> - **Jika `v0.2` BELUM dikumpulkan / masih sebelum tenggat**, Anda dapat memindahkan tag `v0.2` ke commit perbaikan terbaru seperti langkah di bawah.
> - **Jika `v0.2` SUDAH melewati tenggat penilaian resmi**, jangan memindahkan tag lama secara sepihak tanpa izin dosen; tanyakan kepada dosen apakah perbaikan dicatat pada commit terbaru di branch utama atau tag revisi tersendiri (mis. `v0.2.1`), atau ikuti instruksi dosen bila memang diminta memutakhirkan `v0.2`.

### Langkah 1 — Audit Status Git & Pastikan Zero Rahasia/PII Terlacak
```bash
git status
git tag -l -n1
# Pastikan .env, .env.local, .env.test TIDAK masuk dalam git status!
git check-ignore -v .env .env.local .env.test
```

### Langkah 2 — Stage & Commit Seluruh Perubahan Bersih
```bash
git add -A
git status
git commit -m "refactor: complete REST API v1 phase B, harden crypto HKDF/hex/WebCrypto, PAW a11y & Zod schedule validation"
```

### Langkah 3 — Dorong Branch Kerja ke Remote
```bash
git push origin HEAD
```

### Langkah 4 — Memasang / Memutakhirkan Tag Annotated `v0.2`
**Opsi A — Jika tag `v0.2` belum ada atau diizinkan dipindahkan ke commit final sebelum tenggat:**
```bash
# Hapus tag lokal lama jika sudah ada (jalankan hanya bila memang akan memperbarui v0.2)
git tag -d v0.2

# Buat annotated tag baru pada commit HEAD saat ini
git tag -a v0.2 -m "Milestone 2 (v0.2) — Full REST API v1, Crypto HKDF/Hex/WebCrypto HMAC, PAW A11y & Server Zod Validation"

# Dorong tag v0.2 ke GitHub (gunakan --force HANYA jika memperbarui tag lama sebelum tenggat)
git push origin v0.2 --force
```

**Opsi B — Jika tag `v0.2` lama sudah terkunci pasca-tenggat (tetap aman tanpa memindahkan tag lama):**
```bash
git tag -a v0.2-revisi -m "Revisi Pasca-Feedback Dosen PAW & Kriptografi"
git push origin v0.2-revisi
```

### Langkah 5 — Verifikasi Akhir Tag & Commit
```bash
git show --stat v0.2
git ls-remote --tags origin
```
