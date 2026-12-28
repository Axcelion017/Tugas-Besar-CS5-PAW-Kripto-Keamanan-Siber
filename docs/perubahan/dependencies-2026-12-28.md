# Catatan Perubahan & Analisis Dependensi — 28 Desember 2026 (`chore/dependencies`)

- **Branch Git**: `chore/dependencies` (dibuat dari `main` / `origin/main` `4ec6796`)
- **Tanggal & Waktu Eksekusi**: 28 Desember 2026, 23:09 WIB
- **Sumber Evaluasi**: Triase 5 Pull Request Dependabot (`#36`–`#40`) — seluruh pembaruan diterapkan secara manual oleh pengembang pada branch `chore/dependencies` agar riwayat commit tetap murni dan setiap paket melewati verifikasi lokal sebelum di-merge ke `main`.
- **Pengaruh terhadap Tag Rilis**: Tidak memindahkan atau mengubah tag `v0.1`, `v0.2`, `v0.3`, `sec-0.1`, `sec-0.2`, dan `sec-0.3` (`e518f69`).

---

## 1. Daftar Dependensi yang Diperbarui & Analisis Teknis

| Paket | Tipe | Spec Sebelum -> Sesudah | Versi Lockfile Terpasang | Kategori Semver | Analisis Perubahan, Keamanan & Dampak |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `next` | `dependencies` | `^16.4.5` -> `^16.5.3` | `16.4.6` -> **`16.5.3`** | *Minor + Security Patch* | Menutup *security advisory* tingkat **High** pada rilis `16.5.2` (termasuk `GHSA-4f2j-f7g9-g3gf`: *Platform credential disclosure via Server Action redirect*) serta perbaikan stabilitas *query matchers* & Turbopack. Kompatibel penuh dengan App Router, `proxy.ts`, dan `cacheComponents: true` tanpa perubahan kode aplikasi. |
| `eslint-config-next` | `devDependencies` | `^16.4.5` -> `^16.5.3` | `16.4.6` -> **`16.5.3`** | *Minor (Lockstep)* | Diselaraskan tepat dengan `next@16.5.3` agar aturan linting Next.js 16 & React Compiler tetap sinkron dan tidak menimbulkan konflik *peer dependency*. |
| `better-auth` | `dependencies` | `^1.7.30` -> `^1.7.31` | `1.7.30` -> **`1.7.31`** | *Patch (Security & Bugfix)* | Memperkuat validasi *compact cookie cache* agar hanya dibaca bila teks persis cocok dengan tanda tangan server, memperbaiki pencabutan cookie sesi pada integrasi API key, serta menaikkan modulus default JWT `RS256`/`PS256` dari 2048 ke 3072 bit. Tidak mengubah skema Prisma (`users`, `sessions`, `accounts`, `verifications`) maupun konfigurasi `bcryptjs` di `lib/auth.ts`. |
| `vite` | `devDependencies` | `^8.4.2` -> `^8.4.4` | `8.4.2` -> **`8.4.4`** | *Patch (Dev Tooling)* | Pembaruan *patch* dependensi internal bundler untuk runner Vitest (`^5.1.2`). Tidak masuk ke bundel runtime produksi maupun citra Docker `runner` (`npm prune --omit=dev`). |

---

## 2. Daftar PR Dependabot yang Sengaja Ditahan / Ditolak & Alasan

| PR Dependabot | Paket & Usulan Versi | Keputusan | Analisis Risiko Teknis |
| :---: | :--- | :---: | :--- |
| **#40** | `react-dom` `19.2.8` -> `19.3.1` | **Ditolak (Tahan)** | `package.json` mengunci `"react": "19.2.8"` dan `"react-dom": "19.2.8"` secara *exact*. Memperbarui `react-dom` sendirian tanpa menaikkan `react` ke `19.3.1` melanggar *peer dependency* React dan berisiko menyebabkan *runtime version mismatch* (`"react" and "react-dom" must have the same version`). Bila nanti ingin naik ke React `19.3.x`, kedua paket wajib diperbarui serentak dan diuji penuh terhadap React 19 Compiler & Next.js. |
| **#36** | `typescript` `5.9.3` -> `7.1.2` | **Ditolak (Tunda)** | Lompatan **2 versi major sekaligus (`TS 5.x -> TS 7.x` / `typescript-go` native compiler)**. Tidak memuat perbaikan CVE runtime produksi (hanya `devDependencies`), namun berisiko tinggi menimbulkan inkompatibilitas dengan `eslint-config-next`, `typescript-eslint`, Prisma 7, serta opsi `tsconfig.json`. Ditunda hingga ekosistem Next.js/ESLint/Prisma menyatakan dukungan stabil penuh. |

---

## 3. Bukti Verifikasi Riil Pasca-Pembaruan (28 Des 2026, 23:09 WIB)

| Perintah Verifikasi | Hasil Riil | Status | Catatan Analisis |
| :--- | :--- | :---: | :--- |
| `npx prisma generate` | Sukses regenerasi klien Prisma 7 | **LULUS** | Skema 21 model & 17 enum utuh |
| `npm audit --omit=dev` | `found 0 vulnerabilities` | **LULUS** | Nol kerentanan pada seluruh dependensi produksi |
| `npm run lint` | `0` error, `0` warning | **LULUS** | Seluruh aturan ESLint 9 + `eslint-config-next@16.5.3` lulus |
| `npx tsc --noEmit` | `0` error | **LULUS** | Pengetikan statis `typescript@5.9.3` bersih |
| `npm run test:run` | **6/6 berkas, 48/48 tes lulus** (`1.63s`) | **LULUS** | Unit (`otorisasi`, `rateLimit`, `clinical`, `item`, `dasbor/actions`) + integrasi DAL PostgreSQL `produk_uji` |
| `npm run build` | **`Next.js 16.5.3 (Turbopack)` — `60/60` halaman** (`Compiled 402ms`, `TS 1188ms`, `Static 343ms`) | **LULUS** | Seluruh 41 Route Handlers, 60 rute halaman, & `ƒ Proxy` terkompilasi bersih |
| `npm run test:legacy` | `12/20` berkas (`120/155` tes) lulus; `8/20` berkas gagal **bukan** karena dependensi | **CATATAN DB** | Seluruh tes kriptografi (`crypto.test.ts` 11/11, `public-key-crypto.test.ts` 11/11), RBAC (20/20), Zod (19/19), REST API v1 (27/27), Cuaca (6/6), Auth Hardening (4/4), KYD (3/3), & DevOps (6/6) lulus 100%. 8 berkas yang gagal (`faskes*`, `akses-item`, `hapus-item`, `phase1–3`, `transaction`) murni disebabkan perubahan `.env.test` Modul 12 yang kini menunjuk ke DB `produk_uji` (memicu `SAFETY ABORT: wajib memakai produk_test` dan ketiadaan data `prisma/seed.ts` pada `produk_uji`). |

---

## 4. Tindak Lanjut Operasional & Kebijakan Pembaruan Berikutnya
1. **Sinkronisasi Citra Docker**: Saat melakukan deploy/demo container berikutnya, jalankan `docker compose up -d --build` (dan pindai ulang `trivy image jagamedis:sec-0.3`) agar image produksi ikut memuat `next@16.5.3` & `better-auth@1.7.31`.
2. **Penggunaan Ulang Branch `chore/dependencies`**: Untuk pembaruan dependensi di masa depan setelah PR ini di-merge ke `main`, tarik `main` terbaru ke `chore/dependencies` (`git checkout main && git pull origin main && git checkout chore/dependencies && git merge main`), uji seluruh Quality Gates, lalu tambahkan arsip baru di `docs/perubahan/dependencies-YYYY-MM-DD.md`.
