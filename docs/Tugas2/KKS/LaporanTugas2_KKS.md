# Laporan Pengerjaan Tugas 2 Keamanan dan Komputasi Siber (`sec-0.2`)
## Kontrol Akses, Slow Hashing, Hardening VM & Container, Pemindaian Kerentanan, & SBOM

> **Metadata Dokumen**
> - **Mata Kuliah**: Keamanan dan Komputasi Siber (KKS) — Sub-CPMK 3 (Pekan 6, Bobot 10%)
> - **Produk Berjalan**: **JagaMedis** (`v0.3.5`, sebelumnya Resilio-Health) — Next.js 16.4+, React 19, PostgreSQL 17.6 + Prisma 7, 4 Peran RBAC, 21 Route Handlers REST API
> - **Penanda Rilis**: `sec-0.2`
> - **Panduan Demo Langkah-demi-Langkah**: [PANDUAN_UJI_DAN_DEMO.md](./PANDUAN_UJI_DAN_DEMO.md)
> - **Rujukan Register Risiko Tugas 1**: [risk-register.md](../Security/risk-register.md) (`RSK-01` s.d. `RSK-10`)

---

## 0. Penjelasan Arsitektur: Perbedaan Peran Virtual Machine (VM) vs Docker Container

Pada arsitektur produksi maupun pengujian lokal JagaMedis, **Virtual Machine (VM)** dan **Docker Container** memiliki peran yang berbeda secara fundamental namun saling melengkapi:

| Aspek | Virtual Machine (VM — `jagamedis-vm` via Lima / Ubuntu 22.04 LTS) | Docker Container (`gateway`, `app`, `db`) |
| :--- | :--- | :--- |
| **Apa yang Diisolasi** | Memvirtualisasikan **perangkat keras & kernel Linux mandiri** (`Linux 5.15.0-198-generic`, `PID 1: systemd`). | **Membungkus proses aplikasi & dependensinya** di atas kernel host menggunakan *Linux namespaces* & *cgroups* (tanpa kernel sendiri). |
| **Peran pada JagaMedis** | Menjadi **mesin server (Host OS)** yang menjalankan layanan sistem tingkat host: OpenSSH (`sshd`), firewall kernel (`ufw`), parameter kernel (`sysctl`), `auditd`, `fail2ban`, dan diaudit dengan **Lynis**. | Menjadi **kemasan isolasi layanan aplikasi** (`nginx-unprivileged`, `Next.js 16` `USER node`, `PostgreSQL 17` `UID 70`) agar tidak berjalan sebagai `root`, membuang *Linux capabilities* (`cap_drop: ALL`), dan menyembunyikan port `app` & `db` dari publik. |
| **Hubungan Produksi vs Pengujian Lokal macOS** | Di server VPS nyata, Docker berjalan *di dalam* VM Ubuntu yang sudah diperkeras ini. Di macOS (Opsi 1), **Lima (`vz` Apple Virtualization)** menjalankan VM Ubuntu 22.04 LTS nyata untuk audit OS/SSH/Lynis, sementara **Docker Desktop** menjalankan build & isolasi container + Trivy/SBOM secara paralel agar cepat dan hemat memori tanpa mengurangi keaslian pengujian satu pun. |

---

## 1. Kriteria 1 — Autentikasi, Otorisasi, & Least Privilege (35 Poin)

### 1.1 Matriks Akses 4 Peran & 20 Uji Akses Riil Seimbang (`10 Positif vs 10 Negatif`)
- Matriks lengkap 4 peran (`pasien`, `staf`, `nakes`, `admin`) dan seluruh hasil uji terdokumentasi di [security/access-tests.md](../../../security/access-tests.md).
- Pengujian dijalankan secara otomatis melalui **Vitest** pada **`tests/access-control.test.ts`** dengan memanggil langsung kode produksi sesungguhnya: `proxy()` (`proxy.ts`), `requireSession()`, `requireApiSession()`, pencatatan audit `IDOR_BLOCKED`, dan 9 Route Handlers aktual (`/api/v1/faskes`, `/api/v1/faskes/[id]/quarantine`, `/api/v1/appointments/[id]/check-in`, `/api/v1/appointments/[id]/assign-dpjp`, `/api/v1/medical-records`, `/api/v1/medical-records/[id]`, `/api/v1/access-grants/[id]/revoke`, `/api/v1/patients/me/family-members`, `/api/attachments`):
  - **10 Uji Positif (ALLOW — `200`/`201`)**: `P01`–`P10` memverifikasi akses sah untuk `proxy.ts`, Pasien (`P-101`), Staf (`STF-01`), Dokter DPJP (`DOC-01`), dan Admin (`ADM-01`).
  - **10 Uji Negatif (DENY — `307`/`401`/`403`)**: `N01`–`N10` memverifikasi penolakan keras tanpa sesi, BFLA (Pasien/Dokter memanggil Kill-Switch Admin, Staf menulis SOAP), BOLA lintas pasien (RME, citra medis, pencabutan izin, Dokter non-DPJP), serta anti-bypass PIN 6-digit salah.
  - **Hasil Eksekusi Riil**: **`Test Files 1 passed (1) | Tests 20 passed (20)`** dalam `210ms`.

### 1.2 Bukti Riil Penyimpanan Kata Sandi dengan Fungsi Hash Lambat (`Bcrypt`)
- Implementasi menggunakan `bcryptjs` dengan *work factor* **10 putaran salt adaptif (`$2b$10$`)** di `features/auth/session-actions.ts`, `features/auth/register-actions.ts`, `app/api/auth/session/route.ts`, dan `prisma/seed.ts`.
- Bukti kueri riil pada PostgreSQL 17 lokal terhadap 4 akun uji sintetis hasil seed (12 karakter akhir hash disamarkan untuk keamanan, tanpa membuka data pengguna nyata):

```text
ADM-01  | admin        | admin  | len=60 | prefix=$2b$10$ | $2b$10$FOgtAtGNdDOjJQZ68ZZysOV.jm.dRJ3u6VR6IWsAi************
DOC-01  | dr_andi      | nakes  | len=60 | prefix=$2b$10$ | $2b$10$WMO/300Kq1VT17VRCgWdauDveJZg3F93YOUwh.YOW************
P-101   | budi         | pasien | len=60 | prefix=$2b$10$ | $2b$10$C1ZEVBR20u.P3k/Usm27yeKR7jNrVjFOCbyK5zvfe************
STF-01  | suster_maya  | staf   | len=60 | prefix=$2b$10$ | $2b$10$HOUqQ6Q.V9zsVtAhRFdm5.LcHQZvuhfLNExIe/WGT************
bcrypt.compare(patient123) = true
bcrypt.compare(wrongpass)  = false
```

### 1.3 Validasi Token Sesi DB & Peran pada Setiap Operasi Klinis vs Batasan Browser
- **Pemeriksaan Keberadaan Cookie Saja Tidak Memadai**: `proxy.ts` hanya berfungsi sebagai *network boundary* awal (cek keberadaan & panjang minimal cookie `resilio_session_token` sebelum render). Seluruh operasi klinis sesungguhnya — baik Server Actions (`exam-actions.ts`, `exam-support-actions.ts`, `addendum-actions.ts`, `record-actions.ts`, `lookup-actions.ts`, `triage.ts`, `consent.ts`) maupun Route Handlers (`/api/sync/outbox`, `/api/attachments`, `/api/v1/medical-records/*`, `/api/v1/appointments/*`) — wajib memanggil `requireSession(allowedRoles)` (`features/auth/guard.ts`) atau `requireApiSession()` (`lib/api/auth.ts`) yang **mencocokkan token sesi langsung ke tabel `sessions` PostgreSQL**, memeriksa masa kedaluwarsa (`expiresAt`), dan memvalidasi peran serta `access_grants`/PIN 6-digit.
- **Batasan & Penyesuaian Risiko Penyimpanan Kunci & Otorisasi di Browser (`TB-2`)**:
  - Otorisasi tampilan di browser (`RoleNav`, React state, `localStorage`) diperlakukan murni sebagai *presentation layer* (UX), bukan batas keamanan.
  - Pada kondisi berjalan `v0.3.5`, `encryptionKeyHex` masih tersimpan di tabel `patients` dan dikirim ke memori JS browser saat sesi terotorisasi — kelemahan ini didokumentasikan secara transparan pada `THR-09` & `RSK-02` ([risk-register.md](../../KKS/Security/risk-register.md)) dengan kontrol aktif (anti-BOPLA, CSP anti-XSS, cookie `HttpOnly`) dan rencana kontrol lanjutan (`CryptoKey` `extractable: false`, *zeroize* kunci saat logout/*idle*, serta *key wrapping* `PBKDF2`/`Argon2id` berbasis *passphrase*).

---

## 2. Kriteria 2 — Hardening Sistem Operasi VM & Container (30 Poin)

### 2.1 Pengerasan VM Ubuntu 22.04 LTS Nyata (`jagamedis-vm` via Lima / Apple `vz`)
- **Lingkungan VM Nyata**: Ubuntu 22.04 LTS (`Linux lima-jagamedis-vm 5.15.0-198-generic aarch64`, `PID 1: systemd`, 2 vCPU, 2 GiB RAM, 8 GiB Disk), disiapkan oleh [scripts/setup-vm.sh](../../../scripts/setup-vm.sh) dan diperkeras oleh [scripts/harden-os.sh](../../../scripts/harden-os.sh) **tanpa `skip-test` palsu pada Lynis**.
- **Verifikasi Wajib OpenSSH Daemon**:
  ```bash
  limactl shell jagamedis-vm -- sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'
  # Keluaran riil:
  permitrootlogin no
  passwordauthentication no
  ```
- **Kontrol Hardening OS yang Diterapkan**:
  1. Konfigurasi SSH Key-Only (`/etc/ssh/sshd_config.d/00-jagamedis-hardening.conf`): `PermitRootLogin no`, `PasswordAuthentication no`, `PubkeyAuthentication yes`, `KbdInteractiveAuthentication no`, `X11Forwarding no`, `AllowAgentForwarding no`, `Compression no`, `MaxAuthTries 3`, `LogLevel VERBOSE`, dan `Banner /etc/issue.net`.
  2. Firewall `ufw` aktif (*default deny incoming*, *default allow outgoing*), hanya membuka `22/tcp`, `80/tcp`, dan `443/tcp`; port `3000` dan `5432` tidak dibuka ke luar.
  3. Pengerasan kernel `/etc/sysctl.d/99-jagamedis-hardening.conf` (`kptr_restrict=2`, `dmesg_restrict=1`, `yama.ptrace_scope=1`, `sysrq=0`, `fs.suid_dumpable=0`, `rp_filter=1`, `accept_redirects=0`, `log_martians=1`, `tcp_syncookies=1`).
  4. Kebijakan akun & sistem: `UMASK 027`, `PASS_MAX_DAYS 90`, `SHA_CRYPT_MIN_ROUNDS 5000`, `* hard core 0`, izin ketat `/etc/crontab` & `/etc/cron.*`, blacklist modul kernel tak terpakai, legal banner UU PDP No. 27/2022, serta layanan `auditd`, `acct`, `sysstat`, `fail2ban`, `libpam-pwquality`, `rkhunter`, dan `debsums`.
- **Perbandingan Hasil Audit Lynis 3.0.7 Riil (Log Mentah Penuh)**:

| Metrik Lynis 3.0.7 | Sebelum Hardening ([lynis-before.txt](../../../security/lynis-before.txt)) | Sesudah Hardening ([lynis-after.txt](../../../security/lynis-after.txt)) | Status Rubrik |
| :--- | :---: | :---: | :---: |
| **Hardening Index** | **58 / 100** | **75 / 100** *(+17 poin)* | **LULUS ($\ge 70$)** |
| **Tests Performed** | 254 | 263 | Asli (tanpa `skip-test`) |
| **Firewall / Malware Scanner** | Firewall `[V]`, Malware `[X]` | Firewall `[V]`, Malware `[V]` (`rkhunter`) | Aktif |

### 2.2 Pengerasan Docker Container ([Dockerfile](../../../Dockerfile) & [docker-compose.yml](../../../docker-compose.yml))
1. **Seluruh Layanan Berjalan sebagai Pengguna Non-Root**:
   - Container `app` (`jagamedis:sec-0.2`): `USER node` (`uid=1000(node)` terverifikasi via `docker run --rm jagamedis:sec-0.2 id`).
   - Container `db` (`postgres:17-alpine`): `user: "70:70"` (`postgres` non-root).
   - Container `gateway` (`nginxinc/nginx-unprivileged:alpine`): `user: "101:101"` (`nginx` non-root).
2. **Pembatasan Linux Capabilities & Eskalasi Hak**:
   - Ketiga layanan (`gateway`, `app`, `db`) menerapkan `cap_drop: [ALL]` dan `security_opt: [no-new-privileges:true]`.
3. **Port `app` dan `db` TIDAK Dipublikasikan ke Host**:
   - Service `app` hanya mendeklarasikan `expose: ["3000"]` (tanpa `ports:`).
   - Service `db` hanya mendeklarasikan `expose: ["5432"]` (tanpa `ports:`).
   - Akses lokal demo dilayani terkontrol melalui reverse proxy non-root `gateway` di `127.0.0.1:8080` menuju `http://app:3000` pada jaringan bridge internal `resilio_internal_net` ([docker/nginx-unprivileged.conf](../../../docker/nginx-unprivileged.conf)).
4. **Minimalisasi Permukaan Serangan Citra**:
   - Multi-stage build berbasis `node:24-alpine` dengan `apk upgrade --no-cache`, `npm prune --omit=dev`, penghapusan CLI `npm`/`npx`/`yarn` di tahap `runner`, dan `HEALTHCHECK` ke `http://127.0.0.1:3000/api/health`.

---

## 3. Kriteria 3 — Pemindaian Kerentanan Trivy Sebelum–Sesudah & SBOM (20 Poin)

Pemindaian dilakukan secara riil menggunakan **Trivy v0.76.2** terhadap dua citra Docker nyata:
- **Citra Sebelum Perbaikan (`jagamedis:v0.1-before` — [docker/Dockerfile.before](../../../docker/Dockerfile.before))**: single-stage `node:20.9.0-bullseye-slim` berjalan sebagai `root`.
- **Citra Sesudah Perbaikan (`jagamedis:sec-0.2` — [Dockerfile](../../../Dockerfile))**: multi-stage `node:24-alpine` (`Alpine 3.24.4`) non-root `USER node`, `apk upgrade --no-cache`, `npm prune --omit=dev`, penghapusan CLI `npm`, serta pembaruan dependensi aplikasi (`next@^16.4.5` dan overrides `cross-spawn@^7.1.0`, `effect@^3.22.1`, `sharp@^0.35.5` untuk menutup 3 temuan CRITICAL & 4 HIGH yang terdeteksi pada pindai awal).

| Metrik Pemindaian Trivy v0.76.2 | Sebelum ([image-scan-before.txt](../../../security/image-scan-before.txt)) | Sesudah ([image-scan-after.txt](../../../security/image-scan-after.txt)) | Penurunan |
| :--- | :---: | :---: | :---: |
| **Target Citra & Base OS** | `jagamedis:v0.1-before` (`debian 11.8`) | `jagamedis:sec-0.2` (`alpine 3.24.4`) | Migrasi Alpine 3.24.4 |
| **Kerentanan OS (CRITICAL / Total)** | **11 CRITICAL** / 570 Total | **0 CRITICAL** / **0 Total** | **-100%** |
| **Kerentanan Node.js (CRITICAL / Total)** | **2 CRITICAL** / 72 Total | **0 CRITICAL** / **0 Total** | **-100%** |
| **Total Keseluruhan** | **13 CRITICAL / 642 Total** | **0 CRITICAL / 0 Total** | **ZERO VULNERABILITIES** |

- **Software Bill of Materials (SBOM)**: Dihasilkan langsung oleh Trivy dari citra akhir `jagamedis:sec-0.2` dalam format resmi **CycloneDX 1.7** di [security/sbom.cdx.json](../../../security/sbom.cdx.json) dengan **237 komponen nyata** (paket OS Alpine & dependensi runtime Node.js beserta PURL dan metadata).

---

## 4. Kriteria 4 — Keterkaitan dengan Register Risiko Tugas 1 & Demonstrasi (15 Poin)

Setiap kontrol pengerasan pada Tugas 2 merujuk langsung ke ID Risiko pada [docs/KKS/Security/risk-register.md](../Security/risk-register.md):

| ID Kontrol | Kontrol Keamanan yang Diimplementasikan | Rujukan ID Risiko Tugas 1 | Mekanisme Penurunan Risiko & Bukti Verifikasi |
| :--- | :--- | :---: | :--- |
| **CTL-01** | `proxy.ts`, `requireSession()`/`requireApiSession()`, Zero-Trust BOLA Gate + PIN 6-Digit, & 20 Uji Akses Seimbang | **`RSK-01`** | Menurunkan Kemungkinan ($L: 5 \rightarrow 1$) eksploitasi BOLA/BFLA; terbukti `20/20` lulus di `tests/access-control.test.ts` & `security/access-tests.md`. |
| **CTL-02** | Isolasi Port Database (`expose: 5432`, tanpa `ports:`) + Enkripsi AEAD `AES-256-GCM` & `HKDF-SHA256` | **`RSK-02`** | Menurunkan Dampak ($I: 5 \rightarrow 2$) & Kemungkinan ($L: 4 \rightarrow 2$) kebocoran data klinis *at-rest*; terbukti di `docker-compose.yml` & `tests/crypto.test.ts`. |
| **CTL-03** | Verifikasi `HMAC-SHA256` *constant-time* *Fail-Closed* & Validasi Server `Zod v4` | **`RSK-03`** | Menurunkan Kemungkinan ($L: 4 \rightarrow 1$) manipulasi ciphertext/payload; terbukti di `tests/crypto.test.ts` & `tests/validations.test.ts`. |
| **CTL-04** | Slow Hashing `Bcrypt` (`$2b$10$`) & Sesi Persisten PostgreSQL `sessions` (`HttpOnly`) | **`RSK-04`** | Menurunkan Kemungkinan & Dampak kompromi kredensial; terbukti 60-char `$2b$10$` riil di PostgreSQL 17 (`security/access-tests.md`). |
| **CTL-05** | Hardening Host VM Ubuntu `jagamedis-vm` (SSH Key-Only, `PermitRootLogin no`, UFW, Sysctl, Lynis `75`) | **`RSK-04`** | Menurunkan Kemungkinan pengambilalihan server host; terbukti `sshd -T` (`no`/`no`) & `security/lynis-after.txt` (`58 -> 75`). |
| **CTL-06** | Hardening Container (`USER node`, `UID 70`, `UID 101`, `cap_drop: ALL`, port `app` & `db` tidak dipublikasikan, Trivy `0` CVE, SBOM 237 paket) | **`RSK-04`**, **`RSK-05`** | Menurunkan Kemungkinan eksploitasi CVE container & membatasi *blast radius*; terbukti di `Dockerfile`, `docker-compose.yml`, `image-scan-after.txt`, & `sbom.cdx.json`. |
| **CTL-07** | Isolasi Jaringan Bridge Internal `resilio_internal_net`, `HEALTHCHECK` `/api/health`, & Kontrol Admin Kill-Switch | **`RSK-05`** | Menurunkan Dampak propagasi insiden & memantau ketersediaan layanan; terbukti di `docker-compose.yml` & `P10`/`N03`/`N08` `tests/access-control.test.ts`. |

Untuk alur demonstrasi 5 menit dan skrip verifikasi satu perintah (`./scripts/verify-hardening.sh`), rujuk **[PANDUAN_UJI_DAN_DEMO.md](./PANDUAN_UJI_DAN_DEMO.md)**.
