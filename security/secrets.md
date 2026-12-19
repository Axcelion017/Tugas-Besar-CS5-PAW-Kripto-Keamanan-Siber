# Manajemen Rahasia (Secrets Management) & Audit Repositori — JagaMedis (`sec-0.3`)

## 1. Inventaris Variabel Rahasia (Seluruhnya di Luar Git)

Seluruh rahasia dikonfigurasi melalui `.env` lokal atau Docker environment injection (template kosong di [`.env.example`](../.env.example); berkas `.env*` dan `.certs/` dikecualikan di [`.gitignore`](../.gitignore) dan [`.dockerignore`](../.dockerignore)):

| Variabel Lingkungan | Fungsi Keamanan | Kebijakan Rotasi & Panjang Minimal | Status di Git |
| :--- | :--- | :--- | :--- |
| `POSTGRES_PASSWORD` | Kredensial DB PostgreSQL 17 (wajib `${POSTGRES_PASSWORD:?}` di `docker-compose.yml`) | Minimal 24 karakter acak CSPRNG; rotasi tiap 90 hari atau pasca-insiden | Tidak ada (0 hardcode) |
| `DATABASE_URL` | Koneksi Prisma 7 ke PostgreSQL | Mengikuti rotasi `POSTGRES_PASSWORD` | Tidak ada |
| `BETTER_AUTH_SECRET` | Kunci penandatanganan HMAC sesi `better-auth.session_token` | Minimal 32 byte acak (`openssl rand -hex 32`); rotasi tiap 90 hari (mencabut sesi lama) | Tidak ada |
| `SIGNING_KEY_WRAP_SECRET` | Key Encryption Key (KEK) 256-bit (64 hex) untuk membungkus kunci privat `Ed25519` dokter | 64 karakter hex (`openssl rand -hex 32`); rotasi memerlukan *re-wrap* tabel `doctor_signing_keys` | Tidak ada |
| `.certs/server.key` | Kunci privat sertifikat TLS gateway Nginx | Dibangkitkan lokal via `./scripts/generate-local-tls.sh` atau Let's Encrypt/ACME di produksi | Dikecualikan `.gitignore` & `.dockerignore` |

## 2. Pengendalian Kebocoran Log & Bundel Klien
- **Redaksi Log SIEM (`lib/audit/siem-emitter.ts` & `lib/audit-log.ts`)**: Otomatis menyensor nilai 64-hex (256-bit key/digest sensitif), pasangan `password`/`token`/`secret`/`cookie`, dan blok `-----BEGIN ... PRIVATE KEY-----` sebelum dipancarkan ke stdout atau berkas JSONL.
- **3-Tier Boundary (`import "server-only"`)**: Seluruh modul pengakses `process.env` rahasia (`lib/auth.ts`, `features/keys/signing-service.ts`, `lib/db/prisma.ts`) dilindungi `server-only` agar tidak mungkin ter-bundle ke JavaScript browser.
- **Data Sintetis**: Akun uji demo diisolasi di `prisma/fixtures/demo-users.ts` dan dikontrol gerbang `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`.

## 3. Hasil Audit Pemindaian Rahasia Riwayat Git Penuh (`gitleaks 8.30.1`)

Dieksekusi pada seluruh riwayat Git (`42 commits`, `~8.20 MB`) melalui `./scripts/collect-kks-tugas3-evidence.sh` -> [`security/secrets-scan.txt`](./secrets-scan.txt) & [`security/gitleaks.json`](./gitleaks.json):

### 3.1 Triase Temuan Awal Sebelum Allowlist (32 Temuan `generic-api-key` — 0 Rahasia Nyata)
Pemindaian mentah Gitleaks tanpa konfigurasi mencatat **32 peringatan `generic-api-key`** dengan **0 kebocoran kredensial produksi** (0 `.env`, 0 `POSTGRES_PASSWORD`, 0 `BETTER_AUTH_SECRET`, 0 `SIGNING_KEY_WRAP_SECRET`, 0 kunci privat PEM/TLS, 0 token cloud):

| Kelompok Temuan | Jumlah | Berkas / Commit | Klasifikasi & Alasan |
| :--- | :---: | :--- | :--- |
| Vektor uji kriptografi & token mock | 13 | `tests/{crypto,access-control,phase1-security-crypto,v035-rest-api-v1,api-v1-phase-b}.test.ts` | **False Positive** — hex deterministik sintetis (`0123456789abcdef...`) & mock token uji unit |
| Data seed demo lokal sintetis | 1 | `prisma/fixtures/demo-users.ts` | **False Positive** — fixture sintetis pasien demo lokal (`P-101`), terisolasi dari bundel klien |
| Dokumentasi output `curl` praktikum | 2 | `docs/praktikum/modul05.md` | **False Positive** — contoh cookie sesi sementara lokal Modul 5 yang sudah kedaluwarsa |
| Mock Milestone 1–2 (tag `v0.1`/`v0.2` immutable) | 16 | Commit `31814d7`, `ee19e40`, `88ed6f9` (`mockData.ts`, `PasienView.tsx`, `AdminView.tsx`, `DokterView.tsx`, dll.) | **False Positive Historis** — data mock awal sebelum integrasi DB; sudah dihapus dari kode aktif `HEAD` sejak Fase 1 (riwayat commit tidak di-rewrite karena tag `v0.1`/`v0.2` bersifat tetap) |

### 3.2 Verifikasi Pasca-Allowlist Terkendali ([`.gitleaks.toml`](../.gitleaks.toml))
- Allowlist di [`.gitleaks.toml`](../.gitleaks.toml) hanya mengecualikan berkas uji/fixture sintetis di atas dan 3 hash commit historis Milestone 1–2, **tanpa** menonaktifkan deteksi rahasia pada seluruh kode aplikasi (`app/`, `features/`, `lib/`, `docker/`, `.env*`) maupun commit mendatang.
- **Hasil Verifikasi Ulang (`gitleaks detect --source . --redact`)**: **`no leaks found`** (`0` temuan di [`security/gitleaks.json`](./gitleaks.json)).
