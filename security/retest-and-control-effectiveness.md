# Laporan Perbaikan, Uji Ulang (*Retest*), & Efektivitas Kontrol — JagaMedis (`v1.0`)

> **Acuan Rubrik KKS Final Project — Kriteria 5 (Sub-CPMK 6, 12 Poin, C5)**
> - **Asesmen Awal (*Sebelum*)**: [`security/vulnerability-assessment.md`](./vulnerability-assessment.md) & [`security/pentest/before-assessment-2027-01-02.txt`](./pentest/before-assessment-2027-01-02.txt) (`2027-01-02T12:36:05Z`)
> - **Uji Ulang (*Sesudah*)**: [`security/pentest/after-retest-2027-01-02.txt`](./pentest/after-retest-2027-01-02.txt) (`2027-01-02T12:37:36Z`)
> - **Status Temuan High & Critical**: **1/1 temuan High (`VULN-01`) DITUTUP & TERVERIFIKASI** (`0` temuan High/Critical terbuka); `2/2` temuan Medium aktif (`VULN-02`, `VULN-03`) dan `1/1` temuan Low (`VULN-04`) **DITUTUP**; `3` risiko arsitektural (`RES-01..03`) diterima sementara dengan justifikasi & rencana tindak lanjut pada [`security/security-policy.md`](./security-policy.md).

---

## 1. Perbandingan Nyata Sebelum vs Sesudah Perbaikan (*Before vs After Retest*)

| ID | Tingkat Awal | Bukti **Sebelum Perbaikan** (`12:36:05Z`) | Perubahan Teknis yang Diterapkan | Bukti **Sesudah Perbaikan / Retest** (`12:37:36Z`) | Status Akhir |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **VULN-01** | **High** (`7.7`) | Rotasi `X-Forwarded-For: 203.0.113.1..7` pada `POST /api/auth/sign-in/email` menghasilkan **`HTTP 401` sebanyak 7/7 kali** (rate limit ditembus 100%). | Menerapkan **dual-key rate limiting** (per-IP **dan** per-email/identifier target independen dari `X-Forwarded-For`) pada `app/api/auth/[...all]/route.ts` & `lib/api/services/session-service.ts`, plus header `Cache-Control: no-store, private` & log SIEM `scope: "account"`. | Probe identik (`203.0.113.1..7`) kini menghasilkan **`401` (5x) lalu `429` pada percobaan #6 & #7** (`after-retest-2027-01-02.txt` `PROBE-3`). | **CLOSED (Verified)** |
| **VULN-02** | **Medium** (`5.1`) | CSP produksi mengirim `script-src 'self' 'unsafe-inline' 'unsafe-eval'` (`before-assessment` `PROBE-1`). | Menghapus `'unsafe-eval'` pada mode produksi (`NODE_ENV === "production"`) di `next.config.ts` (hanya diizinkan saat `next dev` untuk HMR). | `cek-header.mjs` pada build produksi menampilkan `script-src 'self' 'unsafe-inline'` (**nol `'unsafe-eval'`**) (`after-retest` `PROBE-1`). | **CLOSED (Verified)** |
| **VULN-03** | **Medium** (`4.8`) | `GET /api/v1/medical-records` tidak mengirim `Cache-Control`, `COOP`, maupun `CORP` (`before-assessment` `PROBE-2`). | Menambahkan `Cross-Origin-Opener-Policy: same-origin` & `Cross-Origin-Resource-Policy: same-origin` global serta `Cache-Control: no-store, private` untuk `/api/v1/:path*` & `/api/auth/:path*` di `next.config.ts`. | `curl -sD -` pada `/api/v1/medical-records` memancarkan `Cache-Control: no-store, private`, `Cross-Origin-Opener-Policy: same-origin`, & `Cross-Origin-Resource-Policy: same-origin` (`after-retest` `PROBE-2`). | **CLOSED (Verified)** |
| **VULN-04** | **Low** (`2.3`) | `docker/nginx-unprivileged.conf` mengirim `X-Frame-Options`, `X-Content-Type-Options`, & `Referrer-Policy` tanpa `proxy_hide_header`, menimbulkan duplikasi header. | Menambahkan `proxy_hide_header X-Frame-Options;`, `proxy_hide_header X-Content-Type-Options;`, dan `proxy_hide_header Referrer-Policy;` pada blok `location /` di `docker/nginx-unprivileged.conf`. | Terverifikasi pada `docker/nginx-unprivileged.conf` baris 62–64 (`after-retest` `PROBE-5`) & `docker compose config --quiet` valid. | **CLOSED (Verified)** |

### Cuplikan Verbatim Retest Kunci (`VULN-01` — `PROBE-3`)
```text
SEBELUM (2027-01-02T12:36:05Z):
  Attempt #1 (X-Forwarded-For: 203.0.113.1) -> HTTP 401
  ...
  Attempt #6 (X-Forwarded-For: 203.0.113.6) -> HTTP 401   <-- BYPASSED!
  Attempt #7 (X-Forwarded-For: 203.0.113.7) -> HTTP 401   <-- BYPASSED!

SESUDAH (2027-01-02T12:37:36Z):
  Attempt #1 (X-Forwarded-For: 203.0.113.1) -> HTTP 401
  ...
  Attempt #5 (X-Forwarded-For: 203.0.113.5) -> HTTP 401
  Attempt #6 (X-Forwarded-For: 203.0.113.6) -> HTTP 429   <-- BLOCKED!
  Attempt #7 (X-Forwarded-For: 203.0.113.7) -> HTTP 429   <-- BLOCKED!
```

---

## 2. Justifikasi Penerimaan Risiko Residual (`RES-01` s.d. `RES-03`)

| ID | Risiko Residual | Justifikasi Penerimaan pada `v1.0` | Kontrol Kompensasi Aktif Saat Ini | Rencana Penutupan |
| :---: | :--- | :--- | :--- | :--- |
| **RES-01** | `encryptionKeyHex` pasien di DB & memori JS klien (`RSK-02`) | Migrasi ke *client-side passphrase key wrapping* (`PBKDF2`/`Argon2id` + `X25519` ECDH delegasi dokter) membutuhkan protokol pemulihan akun pasien lintas faskes yang melampaui ruang lingkup rilis `v1.0`. | Anti-BOPLA (`encryptionKeyHex: undefined` tanpa izin aktif), CSP produksi tanpa `'unsafe-eval'` (`VULN-02`), cookie sesi `HttpOnly` 4 jam, `Cache-Control: no-store` (`VULN-03`), & audit log akses. | Roadmap `P-10` (Q1 2027 — PIC: Michael A. Newton) |
| **RES-02** | Ketiadaan MFA/TOTP pada akun `nakes` & `admin` | Implementasi penyedia OTP/TOTP + recovery code direncanakan pada iterasi pasca-`v1.0`. | Dual-key rate limiting anti-spoofing (`VULN-01`), `bcryptjs` `$2b$10$`, TTL sesi 4 jam, verifikasi lisensi e-KYD (`STR`/`SIP`), & `RULE-01` SIEM. | Roadmap `P-08b` (Q1 2027 — PIC: Michael A. Newton) |
| **RES-03** | Rate limiter *in-memory* per proses Node.js | Memadai untuk topologi *single-container* Docker (`jagamedis:v1.0`) & beban uji akademik tanpa menambah infrastruktur Redis eksternal. | Dual-key limiter per-IP + per-account + batas `client_max_body_size 10m` & `mem_limit`/`cpus` Docker. | Roadmap `P-14` (Redis/Upstash — Q2 2027) |

---

## 3. Bukti Uji Ulang Menyeluruh pada Rilis `v1.0` (`2 Januari 2027`)

| Pilar Uji Ulang | Perintah Aktual | Hasil Terverifikasi | Berkas Bukti |
| :--- | :--- | :--- | :--- |
| **Smoke Test End-to-End** | `node scripts/smoke-test.mjs http://127.0.0.1:3105` | **9/9 PASS (100%)** (`health`, `/`, `/login`, `faskes`, `openapi.json`, `401` x3, `cuaca`) | [`after-retest-2027-01-02.txt`](./pentest/after-retest-2027-01-02.txt) |
| **Audit Rahasia Git Penuh** | `gitleaks detect --source . --config .gitleaks.toml --redact` | **59 commits scanned (10.69 MB) — `0` leaks found** | [`secrets-scan.txt`](./secrets-scan.txt), [`gitleaks.json`](./gitleaks.json) |
| **Audit Dependensi Produksi** | `npm audit --omit=dev` | **`found 0 vulnerabilities`** | [`npm-audit-2027-01-02.txt`](./pentest/npm-audit-2027-01-02.txt) |
| **Uji Backup & Restore DB** | `./scripts/backup-restore-test.sh` | **PASS — RTO `1 detik`**, SHA-256 terverifikasi, **5/5 tabel identik** | [`backup-restore-2027-01-02.txt`](./pentest/backup-restore-2027-01-02.txt) |
| **Evaluasi Deteksi SIEM** | `node security/detection/evaluate-logs.mjs --self-test` | **PASS — `TP=4, FP=0, Precision=100%`** (4 aturan `RULE-01..04`) | [`siem-self-test-2027-01-02.txt`](./pentest/siem-self-test-2027-01-02.txt) |
| **Uji Kriptografi Offline** | `npm run test:kripto` | **3/3 berkas, 28/28 tes lulus** (`CRIT-01..06`, `AEAD`, `Ed25519`) | `tests/crypto*.test.ts`, `tests/public-key-crypto.test.ts` |
| **Regresi Penuh & Build** | `tsc`, `eslint`, `test:run`, `test:legacy`, `npm run build` | **0 error**, **27/27 berkas (209/209 tes lulus)**, **60/60 halaman build** | `tests/**`, `.github/workflows/ci.yml` |

---

## 4. Matriks Lengkap Risiko -> Kontrol -> Bukti (`v1.0`)

| ID Risiko | Deskripsi Risiko Prioritas | Tingkat Awal -> Akhir (`v1.0`) | Kontrol Pencegahan & Deteksi Aktual | Bukti Verifikasi Terukur |
| :---: | :--- | :---: | :--- | :--- |
| **RSK-01** | Pengambilalihan akun / *credential brute-force* & *rate-limit bypass* (`ATK-01`) | **Tinggi -> Rendah** | Better Auth 1.7.31 (`bcryptjs` `$2b$10$`, `HttpOnly`, TTL 4 jam), anti-enumeration (`DUMMY_BCRYPT_HASH`), **dual-key rate limit per-IP + per-account** (`VULN-01` ditutup), `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` + log SIEM `WARN`, `RULE-01` -> `PB-02`. | [`after-retest-2027-01-02.txt`](./pentest/after-retest-2027-01-02.txt) (`PROBE-3`: `401x5 -> 429x2`), `tests/v034-auth-hardening-ux.test.ts`, [`siem-self-test-2027-01-02.txt`](./pentest/siem-self-test-2027-01-02.txt) |
| **RSK-02** | Kebocoran / pencurian isi RME terenkripsi di sisi klien atau memori (`ATK-02`) | **Tinggi -> Sedang** *(residual `RES-01`)* | AEAD `AES-256-GCM` + `HKDF-SHA256` + `AAD` + `HMAC-SHA256` constant-time, Anti-BOPLA (`encryptionKeyHex: undefined` tanpa izin), CSP produksi **tanpa `'unsafe-eval'`** (`VULN-02`), `Cache-Control: no-store` & `COOP`/`CORP` (`VULN-03`), kunci privat `Ed25519` terbungkus KEK server-only. | [`after-retest-2027-01-02.txt`](./pentest/after-retest-2027-01-02.txt) (`PROBE-1`, `PROBE-2`), `npm run test:kripto` (**28/28**), `tests/crypto-evaluation.test.ts` (`CRIT-01..06`) |
| **RSK-03** | Akses lintas pasien / BOLA-IDOR & bypass middleware (`ATK-01`) | **Tinggi -> Rendah** | Verifikasi sesi DB + peran + `AccessGrant` / `cakupanItem` di 100% Server Actions & 60 handler API v1 (tidak mengandalkan `proxy.ts`), penolakan `401`/`403`/`404` RFC 9457, `RULE-02` -> `PB-02`. | [`access-tests.md`](./access-tests.md) (`20/20`), `tests/access-control.test.ts`, `tests/api/item-idor.test.ts`, [`after-retest-2027-01-02.txt`](./pentest/after-retest-2027-01-02.txt) (`PROBE-4`) |
| **RSK-04** | Eksposur port internal, container *privileged*, CVE citra, & ransomware faskes (`ATK-03`) | **Tinggi -> Rendah** | Host VM SSH key-only + UFW + Lynis `75/100`; 3 container non-root (`UID 101/1000/70`), `cap_drop: ALL`, `no-new-privileges`, batas `mem_limit`/`cpus`/`pids_limit`, rotasi log JSON, `app`/`db` tanpa `ports:`, `npm ci`, Nginx TLS 1.2/1.3 + HSTS + `proxy_hide_header` (`VULN-04`), *Kill-Switch* `QUARANTINED`, backup `pg_dump` SHA-256 (`RTO 1s`), `PB-01`. | [`lynis-after.txt`](./lynis-after.txt) (`75/100`), [`image-scan-after.txt`](./image-scan-after.txt) (`0` CVE), [`sbom.cdx.json`](./sbom.cdx.json), [`tls-check.txt`](./tls-check.txt), [`backup-restore-2027-01-02.txt`](./pentest/backup-restore-2027-01-02.txt), [`npm-audit-2027-01-02.txt`](./pentest/npm-audit-2027-01-02.txt) |
| **RSK-05** | Manipulasi integritas RME, pemalsuan rujukan, & kebocoran rahasia Git (`ATK-02`, `ATK-03`) | **Tinggi -> Rendah** | `PUT`/`DELETE` RME ditolak `405` (*immutable addendum*), tanda tangan `Ed25519` kanonikal + *domain separator* + kebijakan `COMPROMISED`/`REVOKED`, `POST /api/v1/sync/outbox` menolak tamper HMAC (`422`), `gitleaks` (`0` leak), `RULE-03`/`RULE-04` -> `PB-03`. | `tests/public-key-crypto.test.ts` (`11/11`), `tests/crypto-evaluation.test.ts` (`CRIT-02`, `CRIT-05`, `CRIT-06`), [`gitleaks.json`](./gitleaks.json) (`59` commits, `0` leak), [`siem-self-test-2027-01-02.txt`](./pentest/siem-self-test-2027-01-02.txt) |
