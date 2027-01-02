# Analisis Skenario Serangan Berbasis MITRE ATT&CK — JagaMedis (`v1.0`)

> **Acuan Rubrik KKS Final Project — Kriteria 1 (Sub-CPMK 2, 10 Poin, C4)**
> - **Produk**: JagaMedis — Cryptographic Offline-First HIS & Electronic Medical Record (RME)
> - **Penyusun**: Michael Alexander Newton (NIM: `105224017`)
> - **Basis Threat Model**: [`docs/KKS/Security/threat-model.md`](../docs/KKS/Security/threat-model.md), [`docs/KKS/Security/risk-register.md`](../docs/KKS/Security/risk-register.md), & [`security/detection/rules.json`](./detection/rules.json)

---

## Ringkasan 3 Skenario Serangan Prioritas

Ketiga skenario di bawah dipilih langsung dari risiko tertinggi (`RSK-01` s.d. `RSK-05`) pada sistem rekam medis elektronik dan dipetakan lengkap ke **Tactic & Technique ID MITRE ATT&CK Enterprise**, jalur serangan (*kill-chain*), kontrol pencegahan aktual pada JagaMedis, aturan deteksi SIEM, playbook respons insiden, serta titik pemutusan rantai serangan.

| ID | Nama Skenario Serangan | Risiko Terkait | Tactic & Technique MITRE ATT&CK | Kontrol Pencegahan Utama | Deteksi SIEM & Playbook |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **ATK-01** | **Credential Brute-Force dilanjutkan Enumerasi BOLA / IDOR Lintas Pasien** | `RSK-01`, `RSK-03` | `TA0006` Credential Access (`T1110.001` Password Guessing, `T1110.003` Password Spraying) -> `TA0007` Discovery (`T1087` Account/Object Discovery) -> `TA0009` Collection (`T1213` Data from Information Repositories) | `lib/auth/rateLimit.ts` (`429` + `Retry-After` + `DUMMY_BCRYPT_HASH` anti-enumeration), Better Auth `HttpOnly` 4-jam, `requireApiSession()` + `AccessGrant` + `cakupanItem` (`403`/`404`) | `RULE-01` (Brute-Force >=5/60s) & `RULE-02` (BOLA/IDOR >=3/120s) -> [`PB-02`](./playbooks/PB-02-bola-idor-and-brute-force.md) |
| **ATK-02** | **Kompromi Workstation Dokter & Pemalsuan Surat Rujukan / Modifikasi RME** | `RSK-02`, `RSK-05` | `TA0001` Initial Access (`T1078` Valid Accounts) -> `TA0006` Credential Access (`T1539` Steal Web Session Cookie) -> `TA0040` Impact (`T1565.001` Stored Data Manipulation) | Cookie `HttpOnly` + `SameSite=Lax` + CSP (tanpa `'unsafe-eval'` di produksi), `Ed25519` + Key Wrapping KEK (`SIGNING_KEY_WRAP_SECRET` server-only, kunci privat tak pernah ke browser), *domain separator* RME vs Rujukan, *immutable* `405` pada `PUT`/`DELETE`, kebijakan `COMPROMISED` (`compromisedAt`) | `RULE-03` (Crypto/Signature Tampering >=1, zero-tolerance) & `RULE-04` (Key Compromise / Break-Glass >=1) -> [`PB-03`](./playbooks/PB-03-hmac-tamper-and-key-compromise.md) |
| **ATK-03** | **Infeksi Ransomware pada Node Faskes & Manipulasi Paket Outbox Offline** | `RSK-04`, `RSK-05` | `TA0008` Lateral Movement (`T1021` Remote Services) -> `TA0040` Impact (`T1486` Data Encrypted for Impact, `T1565.002` Transmitted Data Manipulation) | Segmentasi container non-root (`app` UID 1000 & `db` UID 70 tanpa `ports:` ke host, `cap_drop: ALL`), *Ransomware Kill-Switch* (`QUARANTINED` memblokir booking/RME/outbox), `POST /api/v1/sync/outbox` memverifikasi `HKDF` + `HMAC-SHA256` constant-time (`422` Fail-Closed), `onDelete: Restrict` + backup `pg_dump` SHA-256 teruji | `RULE-03` (`HMAC_MISMATCH`) & `RULE-04` (`QUARANTINE_FASKES`) -> [`PB-01`](./playbooks/PB-01-ransomware-kill-switch.md) & [`PB-03`](./playbooks/PB-03-hmac-tamper-and-key-compromise.md) |

---

## 1. Skenario `ATK-01`: Credential Brute-Force & Enumerasi BOLA / IDOR Lintas Pasien

### 1.1 Deskripsi Ancaman & Dampak Klinis
Penyerang eksternal atau pengguna terautentikasi beritikad buruk (misalnya akun pasien `P-102` atau dokter tanpa *Active Encounter*) mencoba menebak kredensial pengguna lain melalui endpoint autentikasi (`/api/auth/sign-in/email`, `/api/v1/auth/session`) lalu memanfaatkan sesi yang diperoleh untuk mengenumerasi ID rekam medis (`/api/v1/medical-records/{id}`), lampiran citra (`/api/v1/attachments/{id}`), atau item faskes (`/api/v1/items/{id}`) milik pasien/pengguna lain demi mencuri data kesehatan sensitif (pelanggaran UU PDP Pasal 4 & Pasal 46).

### 1.2 Rantai Serangan MITRE ATT&CK -> Kontrol Pencegahan -> Deteksi -> Respons

| Tahap Kill-Chain | MITRE Tactic | MITRE Technique | Mekanisme Pencegahan Aktual pada JagaMedis | Mekanisme Deteksi & Bukti |
| :--- | :--- | :--- | :--- | :--- |
| **1. Tebak Sandi & Enumerasi Akun** | `TA0006` Credential Access | `T1110.001` Brute Force: Password Guessing & `T1110.003` Password Spraying | - `lib/auth/rateLimit.ts`: membatasi percobaan login gagal dan mengembalikan `HTTP 429` + header `Retry-After`.<br>- `DUMMY_BCRYPT_HASH` + `UNIFORM_LOGIN_ERROR` (`401`): menyamakan waktu respons & pesan galat agar penyerang tidak dapat membedakan akun ada vs tidak ada (`CWE-204`).<br>- Hash sandi `bcryptjs` `$2b$10$` (`lib/auth.ts`). | - `lib/audit/siem-emitter.ts` mencatat `LOGIN_FAILED` / `BATAS_LAJU_TERLAMPAUI` dalam JSON UTC.<br>- `RULE-01` (`security/detection/rules.json`): memicu alert **`HIGH`** pada `>= 5` kegagalan/IP dalam 60 detik.<br>- Playbook: `PB-02`. |
| **2. Bypass Perimeter Proxy** | `TA0005` Defense Evasion | `T1190` Exploit Public-Facing Application | - `proxy.ts` hanya gerbang optimistik; 100% Route Handler (`/api/v1/*`) dan Server Action (`features/*/actions.ts`) memverifikasi ulang cookie bertanda tangan HMAC terhadap tabel PostgreSQL `sessions` (`expiresAt`) melalui `requireApiSession()` / `requireSession()` / `sesiWajib()` (mitigasi CVE-2025-29927). | - Permintaan tanpa sesi valid langsung ditolak `401 Unauthorized` RFC 9457 (`application/problem+json`).<br>- Teruji oleh `tests/access-control.test.ts` & `e2e/akses.spec.ts`. |
| **3. Enumerasi Objek Lintas Pasien** | `TA0007` Discovery & `TA0009` Collection | `T1087` Account Discovery & `T1213` Data from Information Repositories | - Validasi kepemilikan & `AccessGrant` aktif di sisi server pada seluruh handler RME, lampiran, audit log, dan item (`lib/layanan/item.ts` `cakupanItem`).<br>- Penyaringan Anti-BOPLA: `encryptionKeyHex: undefined` saat `accessAllowed === false`.<br>- Menolak akses lintas objek dengan `403 Forbidden` (RME/lampiran) atau `404 Not Found` (item terisolasi). | - Setiap pelanggaran menulis `IDOR_BLOCKED` / `AKSES_DITOLAK` ke `security_audit_logs` & SIEM UTC.<br>- `RULE-02`: memicu alert **`CRITICAL`** saat `>= 3` event/aktor dalam 120 detik (FP turun dari 2 -> 0 pasca-tuning).<br>- Playbook: `PB-02`. |

**Titik Pemutusan Rantai Serangan**: Rantai diputus di dua lapis — (1) `HTTP 429` menghentikan tebak sandi otomatis pada percobaan ke-4/6, dan (2) meskipun penyerang memiliki sesi pasien sah, validasi *object-level authorization* di server menolak akses ke RME/citra pasien lain (`403`/`404`) sekaligus memicu alarm `RULE-02`.

---

## 2. Skenario `ATK-02`: Kompromi Workstation Dokter & Pemalsuan Rujukan / RME

### 2.1 Deskripsi Ancaman & Dampak Klinis
Stasiun kerja IGD yang digunakan seorang dokter ditinggalkan tidak terkunci atau terinfeksi *infostealer* / skrip berbahaya. Penyerang berupaya (a) mencuri cookie sesi atau kunci privat penandatanganan dokter, (b) mengubah isi rekam medis historis untuk menutupi malpraktik, atau (c) menerbitkan surat rujukan digital palsu mengatasnamakan dokter tersebut ke rumah sakit rujukan.

### 2.2 Rantai Serangan MITRE ATT&CK -> Kontrol Pencegahan -> Deteksi -> Respons

| Tahap Kill-Chain | MITRE Tactic | MITRE Technique | Mekanisme Pencegahan Aktual pada JagaMedis | Mekanisme Deteksi & Bukti |
| :--- | :--- | :--- | :--- | :--- |
| **1. Pencurian Sesi / Eksekusi Skrip** | `TA0006` Credential Access | `T1539` Steal Web Session Cookie | - Cookie `better-auth.session_token` bersifat `HttpOnly`, `SameSite=Lax`, TTL 4 jam (`14400s`, NIST SP 800-63B).<br>- CSP ketat di `next.config.ts` (tanpa `'unsafe-eval'` di produksi, `object-src 'none'`, `frame-ancestors 'none'`). | - Sesi kedaluwarsa otomatis dalam 4 jam; `logoutServerAction` langsung mencabut baris `sessions` di PostgreSQL. |
| **2. Upaya Ekstraksi Kunci Privat Dokter** | `TA0006` Credential Access | `T1552.004` Unsecured Credentials: Private Keys | - Kunci privat `Ed25519` **tidak pernah dikirim ke browser** (`import "server-only"` pada `features/keys/signing-service.ts`).<br>- Di database `doctor_signing_keys`, kunci privat disimpan terbungkus `HKDF-SHA256 + AES-256-GCM + AAD(doctorId, keyId)` dengan `SIGNING_KEY_WRAP_SECRET` dari env server (`lib/crypto/key-wrapping.ts`). | - `tests/public-key-crypto.test.ts` (`B4-1`) & `tests/crypto-evaluation.test.ts` (`CRIT-05`, `CRIT-06`) memverifikasi kunci privat tak pernah bocor dalam plaintext atau ditukar antar dokter. |
| **3. Modifikasi RME / Pemalsuan Rujukan** | `TA0040` Impact | `T1565.001` Data Manipulation: Stored Data Manipulation | - `PUT` & `DELETE /api/v1/medical-records/{id}` ditolak mutlak `405 Method Not Allowed` (Permenkes No. 24/2022); koreksi hanya lewat *addendum* (`version + 1`).<br>- RME (`JAGAMEDIS-RME-SIG-V1`) & Rujukan (`JAGAMEDIS-REF-SIG-V1`) ditandatangani `Ed25519` kanonikal (menolak *cross-protocol replay*).<br>- Dokter dapat menandai kunci `COMPROMISED` di `/nakes/kunci-digital`; `evaluateSigningKeyLifecycle()` otomatis menolak dokumen bertanda tangan `>= compromisedAt`. | - `RULE-03` (`SIGNATURE_INVALID` >= 1, zero-tolerance -> `CRITICAL`).<br>- `RULE-04` (`KEY_REVOKED` / `BREAK_GLASS_ACCESS` >= 1 -> `CRITICAL`).<br>- Playbook: `PB-03` (rotasi/pencabutan kunci & validasi forensik). |

**Titik Pemutusan Rantai Serangan**: Kunci privat dokter terisolasi di server & terbungkus KEK sehingga tidak bisa dicuri dari browser; upaya menimpa RME ditolak `405`; pemalsuan/perubahan 1 bit pada RME atau Rujukan langsung gagal verifikasi `Ed25519` (`100%` deteksi pada 64-byte *bit-flip sweep* `CRIT-02`), dan pencabutan `COMPROMISED` membatalkan dokumen pasca-insiden secara retrospektif.

---

## 3. Skenario `ATK-03`: Ransomware Node Faskes & Manipulasi Outbox Offline

### 3.1 Deskripsi Ancaman & Dampak Klinis
Salah satu klinik/faskes mitra terinfeksi *ransomware* yang mencoba (a) menjangkau layanan database PostgreSQL atau port internal server pusat secara langsung, (b) merusak/mengenkripsi data lokal outbox IndexedDB lalu mengirim paket rusak atau tercemar saat sinkronisasi PWA (`POST /api/v1/sync/outbox`), dan (c) melumpuhkan ketersediaan basis data pusat.

### 3.2 Rantai Serangan MITRE ATT&CK -> Kontrol Pencegahan -> Deteksi -> Respons

| Tahap Kill-Chain | MITRE Tactic | MITRE Technique | Mekanisme Pencegahan Aktual pada JagaMedis | Mekanisme Deteksi & Bukti |
| :--- | :--- | :--- | :--- | :--- |
| **1. Pemindaian & Akses Layanan Internal** | `TA0008` Lateral Movement | `T1021` Remote Services & `T1046` Network Service Discovery | - `docker-compose.yml`: container `app` (`UID 1000`, port `3000`) & `db` (`UID 70`, port `5432`) **tidak mempublikasikan `ports:`** ke host (murni `expose:` pada bridge internal); seluruh container `cap_drop: ALL`, `no-new-privileges:true`, dibatasi `mem_limit`/`cpus`/`pids_limit`.<br>- VM host (`scripts/harden-os.sh`): UFW default deny incoming, SSH key-only (`permitrootlogin no`, `passwordauthentication no`).<br>- Gateway TLS 1.2/1.3 + HSTS + `client_max_body_size 10m`. | - `security/scan-after.txt`, `security/tls-check.txt`, `security/lynis-after.txt` (`75/100`), `./scripts/verify-hardening.sh`. |
| **2. Manipulasi Paket Sync Offline** | `TA0040` Impact | `T1565.002` Data Manipulation: Transmitted Data Manipulation | - `POST /api/v1/sync/outbox` (`lib/api/services/outbox-sync-service.ts`) menolak payload dengan `HMAC-SHA256` tidak cocok (`HTTP 422` RFC 9457 Fail-Closed, tanpa fallback `legacy-aes`).<br>- Validasi format hex ketat (`lib/crypto/hex.ts`). | - Mencatat `HMAC_MISMATCH` ke `security_audit_logs` & SIEM UTC.<br>- `RULE-03` memicu alert **`CRITICAL`** seketika -> `PB-03`. |
| **3. Penyebaran Ransomware / Penghapusan Data** | `TA0040` Impact | `T1486` Data Encrypted for Impact & `T1485` Data Destruction | - **Ransomware Kill-Switch**: Admin mengaktifkan karantina faskes (`PATCH /api/v1/faskes/{id}/quarantine` -> `QUARANTINED`), seketika memblokir booking baru, penulisan RME dokter, dan sinkronisasi outbox faskes tersebut.<br>- Skema Prisma menegakkan `onDelete: Restrict` (mencegah penghapusan berantai).<br>- Backup `pg_dump` + SHA-256 teruji (`scripts/backup-restore-test.sh`, target `RTO <= 15 menit`). | - `RULE-04` (`QUARANTINE_FASKES` -> `CRITICAL`).<br>- Playbook: `PB-01` (isolasi faskes, verifikasi integritas backup, restore DB). |

**Titik Pemutusan Rantai Serangan**: Port internal `app`/`db` tidak terjangkau dari luar; payload sync tercemar ditolak `422` oleh verifikasi HMAC; tombol *Kill-Switch* `QUARANTINED` mengisolasi faskes terinfeksi sebelum merusak integritas pusat; dan jika terjadi kerusakan DB, prosedur restore terverifikasi memulihkan 5 tabel kritis dengan RTO aktual jauh di bawah target 15 menit.
