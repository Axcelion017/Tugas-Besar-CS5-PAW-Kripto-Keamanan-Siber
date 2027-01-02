# ATTRIBUTION & Lisensi Pihak Ketiga — JagaMedis (`v1.0`)

Dokumen ini memisahkan secara transparan antara karya orisinal pengembang, pustaka/perangkat lunak sumber terbuka pihak ketiga beserta lisensinya, layanan eksternal, standar teknis acuan, dan catatan bantuan AI pada produk **JagaMedis (`v1.0`)**.

---

## 1. Karya Orisinal Pengembang

- **Produk**: JagaMedis — Cryptographic Offline-First Hospital Information System (HIS) & Electronic Medical Record (RME)
- **Pencipta / Pengembang**: **Michael Alexander Newton** (NIM: `105224017`)
- **Lisensi Proyek**: MIT License (lihat [LICENSE](./LICENSE))
- **Cakupan Karya Orisinal**:
  - Arsitektur domain HIS 4 peran (`pasien`, `staf`, `nakes`, `admin`) pada `app/`, `features/` (12 domain modular), dan `components/` (termasuk ikon SVG monokrom di `components/ui/Icons.tsx`).
  - Skema relasional PostgreSQL 21 model & 17 enum (`prisma/schema.prisma`), migrasi, dan seeder idempoten (`prisma/seed.ts`, `prisma/fixtures/*`).
  - Kontrak & implementasi 36 Route Handlers REST API v1 (60 handler modular di `lib/api/handlers/`) berstandar RFC 9457 & OpenAPI 3.1 (`docs/api/openapi.yaml`).
  - Modul komposisi kriptografi terapan (`lib/crypto/*`, `features/medical-records/crypto-service.ts`, `features/keys/*`) menggunakan primitif standar W3C Web Crypto API (`HKDF-SHA256`, `AES-256-GCM` + AAD, `HMAC-SHA256`, `Ed25519` + Key Wrapping KEK).
  - Emitter SIEM UTC (`lib/audit/siem-emitter.ts`), mesin deteksi 4 aturan & playbook IR (`security/detection/`, `security/playbooks/`), konfigurasi pengerasan Docker/Nginx/OS (`Dockerfile`, `docker-compose.yml`, `docker/`, `scripts/`), serta suite 209 pengujian otomatis & E2E Playwright (`tests/`, `e2e/`).
- **Bantuan AI**: Seluruh penggunaan asisten AI selama pengembangan, refactoring, pengujian, dan dokumentasi dicatat secara kronologis dan dapat diaudit pada [AI_LOG.md](./AI_LOG.md).

---

## 2. Pustaka Runtime (`dependencies` pada `package.json`)

| Paket | Versi Terpasang | Lisensi | Peran pada JagaMedis |
| :--- | :--- | :---: | :--- |
| `next` | `^16.5.3` | MIT | Framework full-stack React App Router, Server Actions, Route Handlers, & Turbopack |
| `react` & `react-dom` | `19.2.8` | MIT | Pustaka antarmuka komponen & Server/Client Components |
| `@prisma/client` & `@prisma/adapter-pg` | `^7.10.1` | Apache-2.0 | ORM tipe-aman & driver adapter PostgreSQL untuk Prisma 7 |
| `pg` | `^8.23.1` | MIT | Driver koneksi & connection pool PostgreSQL native Node.js |
| `better-auth` | `^1.7.31` | MIT | Autentikasi sesi persisten PostgreSQL & cookie bertanda tangan HMAC |
| `bcryptjs` | `^3.0.3` | MIT | Hashing kata sandi `$2b$10$` (10 rounds, hemat memori untuk container/VM) |
| `zod` | `^4.6.7` | MIT | Validasi skema payload klinis, autentikasi, & REST API v1 di klien dan server |
| `recharts` | `^3.10.1` | MIT | Visualisasi grafik tren tanda vital (tekanan darah sistolik/diastolik) |
| `server-only` | `^0.0.1` | MIT | Penjaga batas *compile-time* agar modul server tidak pernah terbawa ke bundel klien |

---

## 3. Pustaka Pengembangan & Pengujian (`devDependencies` pada `package.json`)

| Paket | Versi Terpasang | Lisensi | Peran pada JagaMedis |
| :--- | :--- | :---: | :--- |
| `typescript` | `^5` | Apache-2.0 | Sistem tipe statis & kompilasi ketat (`tsc --noEmit`) |
| `tailwindcss` & `@tailwindcss/postcss` | `^4` | MIT | Framework styling utilitas CSS v4 |
| `eslint` & `eslint-config-next` | `^9` / `^16.5.3` | MIT | Analisis statis kode, aturan React 19 Compiler, & aksesibilitas |
| `prisma` | `^7.10.1` | Apache-2.0 | CLI migrasi database & pembangkit Prisma Client |
| `vitest`, `@vitest/coverage-v8`, `vite`, `@vitejs/plugin-react`, `vite-tsconfig-paths` | `^5.1.2` / `^8.4.4` | MIT | Runner pengujian unit, integrasi DAL, regresi keamanan, & uji kriptografi offline (`test:kripto`) |
| `@testing-library/react`, `@testing-library/dom`, `jsdom` | `^16.3.3` / `^10.4.2` / `^31.3.0` | MIT | Lingkungan DOM & pengujian komponen React |
| `@playwright/test` | `^1.66.1` | Apache-2.0 | Pengujian E2E peramban nyata lintas peran (`e2e/*.spec.ts`) |
| `tsx` | `^4.23.15` | MIT | Eksekusi skrip seeder & utilitas TypeScript |
| `dotenv` & `dotenv-cli` | `^18.0.10` / `^11.1.0` | BSD-2-Clause / MIT | Pengelolaan variabel lingkungan lokal & basis data uji `.env.test` |
| `@types/{bcryptjs,node,pg,react,react-dom}` | Terkunci di `package-lock.json` | MIT | Definisi tipe TypeScript (DefinitelyTyped) |

---

## 4. Infrastruktur, Alat Keamanan, Layanan Eksternal, & Aset

| Komponen / Layanan | Lisensi / Ketentuan | Peran |
| :--- | :--- | :--- |
| **PostgreSQL 17 (`postgres:17-alpine`)** | PostgreSQL License | Basis data relasional utama & basis data uji (`produk_test`) |
| **Node.js 24 Alpine (`node:24-alpine`)** | MIT | Runtime JavaScript server & base image multi-stage container |
| **Nginx Unprivileged (`nginxinc/nginx-unprivileged:alpine`)** | BSD-2-Clause | Reverse proxy non-root (`UID 101`) terminasi TLS 1.2/1.3 & HSTS |
| **W3C Web Crypto API** | W3C Recommendation (Browser & Node.js Built-in) | Primitif kriptografi native tanpa dependensi kripto pihak ketiga |
| **Open-Meteo Forecast API** | CC BY 4.0 (Non-commercial / Open API) | Integrasi data cuaca server-only pada `/api/v1/cuaca` & `KartuCuaca` |
| **Google Font Montserrat (`next/font/google`)** | SIL Open Font License 1.1 | Tipografi antarmuka aplikasi |
| **Redocly CLI (`@redocly/cli`)** | MIT | Validasi lint OpenAPI 3.1 & pembangkit dokumentasi HTML `docs/api/index.html` |
| **Gitleaks** | MIT | Pemindaian kebocoran rahasia pada riwayat Git & CI (`security/gitleaks.json`) |
| **Trivy (Aqua Security)** | Apache-2.0 | Pemindaian kerentanan container image & pembuatan SBOM CycloneDX 1.7 |
| **Lynis (CISOfy)** | GPL-3.0 | Audit hardening host Ubuntu VM (`security/lynis-*.txt`) |
| **OWASP ZAP** | Apache-2.0 | Dynamic Application Security Testing (DAST) terbatas pada lingkungan uji sendiri |
| **GitHub Actions (`actions/checkout`, `actions/setup-node`, `gitleaks-action`)** | MIT | Automasi pipeline CI/CD pada `.github/workflows/ci.yml` |

---

## 5. Standar Teknis, Akademik, & Regulasi Acuan

- **Regulasi Kesehatan & Privasi Indonesia**: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP) dan Permenkes No. 24 Tahun 2022 tentang Rekam Medis Elektronik (RME).
- **Standar Kriptografi**: NIST SP 800-38D (`AES-256-GCM`), RFC 5869 (`HKDF-SHA256`), RFC 2104 (`HMAC-SHA256`), RFC 8032 & NIST FIPS 186-5 (`Ed25519`), serta NIST SP 800-57 (Manajemen Siklus Hidup Kunci).
- **Standar Keamanan Siber & Web**: OWASP Top 10:2025, OWASP API Security Top 10 (2023), OWASP ASVS v4.0, NIST SP 800-63B (Sesi Autentikasi), ISO/IEC 27799 (Keamanan Informasi Kesehatan & *Break-Glass*), CIS Docker Benchmark, MITRE ATT&CK Enterprise, FIRST CVSS v4.0, RFC 9457 (*Problem Details for HTTP APIs*), RFC 6265bis (HTTP Cookies), dan OpenAPI Specification 3.1.0.
- **Standar Kualitas & Evaluasi Usability**: ISO/IEC 25010, WCAG 2.1 Level AA, System Usability Scale (SUS) adaptasi Bahasa Indonesia (Sharfina & Santoso, 2016) beserta skala interpretasi adjektif (Bangor, Kortum, & Miller, 2009).
