# Rencana Perbaikan Kerentanan, Hardening Alur Keamanan, & Integrasi SIEM Eksternal (Tentatif) — JagaMedis

- **Tanggal Penyusunan**: 11 Desember 2026
- **Baseline Kode**: `v0.3.6` (branch `Fiksasi-Tugas-2`)
- **Status**: **PERENCANAAN / TENTATIF (Belum Diimplementasikan)** — Dokumen ini menjadi acuan prioritas perbaikan keamanan lanjutan dan opsi integrasi SIEM eksternal bila diputuskan untuk dieksekusi pada tahap berikutnya (Milestone `v0.4` / `v1.0` / Tugas 3).
- **Pembandingan Visual & Dampak Terhadap 8 Pilar *Secure by Design***: Lihat Bagian 9 pada [docs/KKS/Security/secure-by-design.md](../KKS/Security/secure-by-design.md#bagian-9--perencanaan-perubahan-to-be-pembandingan-as-is-vs-to-be--proyeksi-hasil).

---

## 1. Analisis Kerentanan Saat Ini & Langkah Perubahan Implementasi

Berdasarkan inspeksi langsung terhadap kode aktif JagaMedis (`v0.3.6`), berikut 6 kelompok celah keamanan yang masih dapat terjadi beserta rencana penanganannya:

### 1.1 `[KRITIS — P0]` Kunci Enkripsi Pasien Mentah di DB & `localStorage` Browser (`RSK-02` / `CWE-321` / `OWASP A02`)
- **Kondisi & Lokasi Saat Ini**:
  - `prisma/schema.prisma` (`patients.encryption_key_hex`) menyimpan kunci simetris 256-bit mentah (*unwrapped*).
  - `lib/api/services/session-service.ts` dan `features/auth/session-actions.ts` menyertakan `encryptionKeyHex` ke payload `UserSession`, lalu disimpan ke `localStorage` (`resilio_active_session`) oleh `lib/client/session.ts`.
  - `lib/api/services/outbox-sync-service.ts` membaca `patient.encryptionKeyHex` di server untuk verifikasi dekripsi saat sinkronisasi.
- **Apa yang Bisa Terjadi**: Jika terjadi *database dump* atau 1 celah XSS di browser, penyerang langsung memperoleh kunci mentah dan dapat mendekripsi seluruh isi RME (arsitektur saat ini baru *application-level encryption*, belum *True Zero-Knowledge*).
- **Rencana Perubahan & Penanganan**:
  1. **Quick Win**: Hapus `encryptionKeyHex` dari `UserSession` dan `localStorage`; muat kunci hanya di RAM browser sebagai `CryptoKey` (`extractable: false`) dan nolkan (*zeroize*) saat logout atau idle timeout.
  2. **Target Penuh (`P-10`)**: Terapkan **Passphrase-Based Key Wrapping** (`Argon2id`/`PBKDF2` di browser) agar DB hanya menyimpan `wrapped_key` + `salt`; gunakan **X25519 / ECDH Envelope Encryption** untuk delegasi kunci ke dokter DPJP.
  3. Ubah `outbox-sync-service.ts` agar memverifikasi struktur/signature integritas tanpa server perlu memegang kunci dekripsi pasien.
- **Alasan Perubahan**: Memenuhi arsitektur *True Zero-Knowledge* serta kewajiban perlindungan ketat Data Pribadi Spesifik kesehatan (**UU PDP No. 27/2022 Pasal 4 & 35**).
- **Hasil dari Perubahan**: Pencurian database maupun akses ke `localStorage` tidak dapat membongkar kunci maupun isi rekam medis; server murni hanya menyimpan ciphertext buram.

### 1.2 `[TINGGI — P0]` CSP Mengizinkan `'unsafe-inline'` dan `'unsafe-eval'` (`OWASP A05` / `CWE-79`)
- **Kondisi & Lokasi Saat Ini**:
  - `next.config.ts` menetapkan `script-src 'self' 'unsafe-inline' 'unsafe-eval'`.
- **Apa yang Bisa Terjadi**: Jika terjadi injeksi skrip (XSS) pada komponen atau dependensi klien, CSP tidak memblokir eksekusi inline script sehingga penyerang dapat membaca data RME yang sedang terdekripsi di DOM/`localStorage` dan memanggil `/api/v1/*` atas nama sesi aktif korban.
- **Rencana Perubahan & Penanganan**:
  1. Pindahkan pembangkitan header CSP ke `proxy.ts` dengan **CSPRNG `nonce` per permintaan** (`script-src 'self' 'nonce-<random>' 'strict-dynamic'`).
  2. Hapus `'unsafe-eval'` di mode produksi (`NODE_ENV === "production"`) dan tambahkan `Strict-Transport-Security` (HSTS) ketika HTTPS aktif.
- **Alasan Perubahan**: `'unsafe-inline'` melumpuhkan fungsi utama CSP dalam memblokir injeksi skrip berbahaya (**OWASP A05 / CWE-79**).
- **Hasil dari Perubahan**: Browser secara native menolak seluruh skrip injeksi tak ber-nonce sehingga permukaan dampak XSS menyempit drastis.

### 1.3 `[TINGGI — P1]` Celah Otorisasi Spesifik pada Outbox Sync, PIN 6-Digit, & Status Akun `PENDING` (`OWASP A01:2025`)
- **Kondisi & Lokasi Saat Ini**:
  1. `lib/api/services/outbox-sync-service.ts`: memakai fallback `actor.session.faskesId || "FAS-01"` dan belum memverifikasi ulang apakah dokter pengirim memiliki `ActiveEncounter` / `AccessGrant` aktif untuk `item.patientId`.
  2. `appointments.consent_pin`: disimpan plaintext 6 digit tanpa batas percobaan gagal khusus (*anti brute-force*) pada `POST /api/v1/appointments/[id]/assign-dpjp`.
  3. `lib/api/services/session-service.ts`: akun berstatus `PENDING` (belum lolos e-KYC/e-KYD) tetap menerima sesi (untuk *Progressive Onboarding*), sehingga endpoint klinis rawan ditembak langsung jika lupa mengecek `session.status === "VERIFIED"`.
- **Apa yang Bisa Terjadi**: Dokter tanpa izin dapat menyisipkan catatan sinkronisasi ke `patientId` lain, staf nakal dapat melakukan *brute-force* PIN 6-digit lewat API berulang kali, atau akun `PENDING` menembak endpoint transaksi sebelum disetujui admin.
- **Rencana Perubahan & Penanganan**:
  1. Hapus fallback `|| "FAS-01"` di `outbox-sync-service.ts` (tolak `403` jika `faskesId` kosong) dan wajibkan cek kepemilikan `ActiveEncounter` / `AccessGrant` antara dokter dan `item.patientId`.
  2. Tambahkan **batas gagal maksimal 5x** pada verifikasi PIN `assign-dpjp` (blokir/regenerasi PIN + kirim alert SIEM) serta simpan PIN dalam bentuk hash ber-TTL.
  3. Tambahkan opsi `requireVerified: true` pada `requireApiSession()` (`lib/api/auth.ts`) dan `requireSession()` (`features/auth/guard.ts`) untuk seluruh endpoint klinis dan transaksi.
- **Alasan Perubahan**: Menutup celah **OWASP A01:2025 (*Broken Access Control*)** pada jalur API non-UI agar aturan *Least Privilege* dan *Explicit Consent* tidak memiliki jalan pintas.
- **Hasil dari Perubahan**: Zero peluang *cross-patient injection* lewat sinkronisasi offline, *brute-force* PIN 6-digit terhenti otomatis pada percobaan ke-5, dan akun `PENDING` terkunci di lapisan server.

### 1.4 `[TINGGI — P1]` Manajemen Sesi & Rate Limiting di Lapisan Autentikasi (`OWASP A07:2025` / `CWE-307` / `CWE-384`)
- **Kondisi & Lokasi Saat Ini**:
  1. `lib/api/services/session-service.ts` & `features/auth/session-actions.ts`: token sesi dibangkitkan via `crypto.randomUUID()` (122-bit) dan disimpan mentah sebagai PK tabel `sessions`.
  2. `lib/auth/sessionStore.ts`: masih memiliki L1 cache RAM jangka panjang yang meloloskan sesi tanpa cek ulang `isRevoked` di DB, serta meloloskan login di memori bila `prisma.session.upsert` gagal (*fail-open*).
  3. `lib/auth/rateLimit.ts`: berbasis `Map` RAM in-memory (hilang saat restart & tidak sinkron antar instance), `session-service.ts` mempercayai `x-forwarded-for` mentah, dan `session-actions.ts` mengunci per `cleanId` tanpa IP (rawan *account lockout DoS*).
  4. Belum tersedia **MFA** untuk peran berhak istimewa (`nakes`, `staf`, `admin`).
- **Apa yang Bisa Terjadi**: Jika tabel `sessions` bocor (*read-only SQLi*), token aktif langsung dapat dipakai membajak akun; pencabutan sesi oleh admin dapat tertunda di cache RAM; penyerang dapat memalsukan header `X-Forwarded-For` atau merestart serangan *brute-force*; akun `nakes`/`staf`/`admin` yang sandinya bocor langsung diambil alih tanpa faktor kedua.
- **Rencana Perubahan & Penanganan**:
  1. Bangkitkan token sesi 256-bit (`crypto.randomBytes(32).toString("hex")`) dan simpan hanya **hash SHA-256** token pada `sessions.token_hash`.
  2. Ubah `registerSessionAsync` menjadi *Fail-Closed* dan hapus L1 cache jangka panjang agar pencabutan sesi (*instant revocation*) dan penonaktifan akun (`SUSPENDED`) berlaku seketika.
  3. Pindahkan rate limiter ke **Redis / PostgreSQL** + tambahkan `limit_req_zone` di Nginx `gateway` (percaya hanya `$remote_addr` reverse proxy tepercaya).
  4. Terapkan **MFA berjenjang** (`P-08b`): TOTP (RFC 6238) + recovery codes atau Email OTP (hashed HMAC-SHA256, TTL 5 menit, maks. 5 percobaan) untuk `nakes`, `staf`, dan `admin`.
- **Alasan Perubahan**: Memenuhi **OWASP A07:2025 (*Authentication Failures*)** dan **NIST SP 800-63B (AAL2)** agar kebocoran kata sandi atau tabel sesi tidak berujung pada pengambilalihan akun klinis.
- **Hasil dari Perubahan**: Token sesi di DB tidak berguna bagi penyerang, pencabutan sesi berlaku instan di seluruh replika server, rate limit kebal *spoofing* header & restart, serta akun kritis terlindungi autentikasi dua faktor (termasuk TOTP luring untuk kondisi faskes offline).

### 1.5 `[MENENGAH — P1]` Kebocoran Metadata Klinis Plaintext di Basis Data (`UU PDP Pasal 4` / `P-07`)
- **Kondisi & Lokasi Saat Ini**:
  - `prisma/schema.prisma` (`medical_records`) masih menyimpan `diagnosisShort` dan `vitalSignsTrend` dalam bentuk plaintext di samping `encryptedPayload`.
- **Apa yang Bisa Terjadi**: Kebocoran database tetap membuka informasi penyakit sensitif pasien dan riwayat tanda vitalnya langsung dari kolom plaintext meskipun isi SOAP terenkripsi.
- **Rencana Perubahan & Penanganan**:
  - Pindahkan `diagnosisShort` dan `vitalSignsTrend` sepenuhnya ke dalam `encryptedPayload` AES-256-GCM; pertahankan hanya indeks minimal (`primary_icd10`) yang tidak mengungkap narasi klinis.
- **Alasan Perubahan**: Menutup celah kebocoran metadata klinis sesuai asas minimisasi data **UU PDP No. 27/2022 Pasal 4**.
- **Hasil dari Perubahan**: Seluruh narasi penyakit dan riwayat tanda vital pasien terlindungi sepenuhnya di dalam ciphertext terautentikasi.

### 1.6 `[MENENGAH — P2]` Transport HTTP Gateway, Audit Log Belum *Hash-Chained*, & Sisa Cache IndexedDB
- **Kondisi & Lokasi Saat Ini**:
  - `docker/nginx-unprivileged.conf` masih `listen 8080` HTTP polos (aman hanya pada `127.0.0.1` lokal, rentan MITM jika dibuka ke jaringan/LAN/VPS).
  - `security_audit_logs` berada pada database yang sama dengan aplikasi dan belum memiliki rantai hash antar-baris (`prev_hash` -> `row_hash`).
  - `lib/storage/indexedDb.ts` (`cached_active_patients`) dapat tertinggal di komputer poli bersama jika nakes lupa logout.
- **Apa yang Bisa Terjadi**: Jika dipasang di jaringan LAN/VPS tanpa HTTPS, lalu lintas rentan penyadapan (MITM); jika penyerang menguasai DB, ia dapat menghapus jejak baris log tanpa terdeteksi; pengguna berikutnya pada komputer poli bersama dapat melihat sisa cache pasien di browser.
- **Rencana Perubahan & Penanganan**:
  1. Aktifkan **TLS 1.3 (HTTPS)** + `Secure` cookie wajib di reverse proxy saat deployment jaringan/VPS.
  2. Tambahkan **hash chain** (`prevHash` + `entryHash`) pada `security_audit_logs` agar penghapusan/modifikasi satu baris terdeteksi secara matematis.
  3. Tambahkan **auto-idle logout (15 menit)** + penghapusan otomatis store `cached_active_patients` di IndexedDB saat logout.
- **Alasan Perubahan**: Melindungi data *in-transit*, menjamin barang bukti forensik bersifat *tamper-evident* (**UU ITE & UU PDP Pasal 46**), serta melindungi privasi pasien pada stasiun kerja bersama di klinik/IGD (**ISO 27799**).
- **Hasil dari Perubahan**: Komunikasi jaringan terenkripsi penuh, rekayasa/penghapusan 1 baris log langsung memutus rantai hash, dan komputer poli yang ditinggalkan otomatis bersih dari cache pasien.

---

## 2. Alur Sistem Keamanan Target (Pasca-Hardening)

```text
[Browser / PWA]
  ├─ CSP Nonce ketat (tanpa unsafe-inline/unsafe-eval) + HTTPS TLS 1.3 + HSTS
  ├─ Kunci pasien di RAM (CryptoKey extractable:false, dibungkus Argon2id/PBKDF2)
  └─ Idle Timeout 15m -> Zeroize key RAM + Wipe cache IndexedDB
         │
         ▼
[Nginx Gateway Non-Root (UID 101)]
  └─ TLS 1.3 + Rate Limit IP tepercaya ($remote_addr) + Security Headers
         │
         ▼
[Next.js App Non-Root (UID 1000)]
  ├─ proxy.ts (perimeter + CSP Nonce)
  ├─ Login: Rate Limit terdistribusi + Bcrypt + MFA (nakes/staf/admin)
  │         -> Token 256-bit (disimpan SHA-256 hash di PostgreSQL, Fail-Closed)
  ├─ Guard: requireSession / requireApiSession (cek DB revocation + VERIFIED + RBAC + BOLA + Karantina)
  ├─ Assign DPJP: Rate-limit maks. 5x gagal pada PIN 6-digit hashed
  └─ Outbox Sync: Cek encounter/grant dokter-pasien + verifikasi integritas tanpa kunci dekripsi server
         │
         ▼
[PostgreSQL 17 Internal (UID 70) + Out-of-Band SIEM (Opsional)]
  ├─ Ciphertext AEAD+HKDF (tanpa diagnosisShort/vitalSignsTrend plaintext, tanpa encryptionKeyHex mentah)
  └─ security_audit_logs berantai hash (prevHash -> entryHash) + pancaran JSON out-of-band
```

---

## 3. Rencana Tentatif Integrasi SIEM Eksternal Hybrid (`SIEM-OPT`)

### 3.1 Prinsip Arsitektur: Pertahankan Peran `admin`, Tambahkan SIEM *Out-of-Band*
- **Kondisi Saat Ini & Apa yang Bisa Terjadi**: Pemantauan SIEM (`/admin/siem-monitor`) saat ini hanya membaca `security_audit_logs` pada DB yang sama dengan aplikasi. Akibatnya sistem buta terhadap serangan di lapisan OS VM Ubuntu atau container (brute-force SSH, modifikasi `/etc/ssh/sshd_config`, *flood* Nginx), dan bila DB utama rusak/terenkripsi ransomware, jejak audit ikut terdampak.
- **Perubahan**: Pertahankan peran **`admin`** sebagai *business control plane* (verifikasi e-KYC/e-KYD, Master Faskes, *Ransomware Kill-Switch*, Trouble Tickets, dan *Application Audit Viewer*), lalu tambahkan *Structured JSON Audit Emitter* (`stdout` / `siem.jsonl`) yang dikirim *out-of-band* ke **Wazuh Agent** atau **Grafana Loki**.
- **Alasan Perubahan**: Memisahkan kendali bisnis dari telemetri keamanan, memastikan salinan log tersimpan *tamper-resistant* di luar DB aplikasi, serta memberi deteksi ancaman lintas layer (OS + container + aplikasi).
- **Hasil dari Perubahan**: Korelasi insiden penuh dari level kernel/OS hingga event klinis (`IDOR_BLOCKED`, `HMAC_MISMATCH`, `BREAK_GLASS`, `QUARANTINE_FASKES`) tanpa mengganggu peran `admin` maupun fitur aplikasi yang sudah berjalan.

### 3.2 Perbandingan Opsi SIEM Eksternal

| Opsi | Cakupan Keamanan | Estimasi RAM Lokal | Kesesuaian untuk JagaMedis |
| :--- | :--- | :---: | :--- |
| **Wazuh** (Wazuh Agent + Manager/Indexer/Dashboard) | **SIEM + XDR Penuh**: FIM, SCA (CIS Ubuntu), deteksi SSH brute-force, rootkit, + *custom JSON rules* untuk event JagaMedis & Nginx. | ~4–6 GB RAM | **Rekomendasi utama untuk KKS** (dijalankan *on-demand* saat demo atau di host/VM ber-RAM >= 16 GB). |
| **Grafana Loki + Alloy/Promtail + Grafana** | **Log Aggregation & Alerting**: Koleksi log JSON dari `app`, `gateway` (Nginx), `db`, dan `auth.log` VM dengan query LogQL + alert. | ~300–500 MB RAM | **Alternatif ringan untuk laptop RAM 8 GB**, dipadukan dengan `auditd`/`fail2ban` di VM Ubuntu. |
| **Elastic Stack (ELK / Elastic Security)** | SIEM & korelasi enterprise penuh. | >= 6–8 GB RAM | *Overkill* dan terlalu berat untuk lingkungan tugas besar lokal. |

### 3.3 Rancangan Teknis *Vendor-Agnostic* (Tanpa Mengubah Logika Bisnis)
1. **Structured JSON Audit Emitter** (mis. `lib/audit/siem-emitter.ts` dipanggil di dalam `recordSecurityAuditBestEffort` pada `features/auth/guard.ts`):
   - Setiap kali event keamanan ditulis ke `security_audit_logs`, sistem juga memancarkan 1 baris JSON terstruktur ke `stdout` (atau file log ter-mount `/var/log/jagamedis/siem.jsonl`) dengan skema:
     ```json
     {"channel":"JAGAMEDIS_SIEM","timestamp":"2026-12-11T00:00:00.000Z","action":"IDOR_BLOCKED","severity":"CRITICAL","actorId":"P-101","actorRole":"pasien","targetResource":"/api/v1/medical-records/REC-002","ipAddress":"127.0.0.1"}
     ```
2. **Integrasi Collector**:
   - **Jalur Wazuh**: Pasang `wazuh-agent` pada `jagamedis-vm` / sidecar log collector dengan `<log_format>json</log_format>` membaca log aplikasi + log akses Nginx `gateway` + `/var/log/auth.log` VM, lalu tambahkan 1 berkas *custom rules* XML untuk memicu alert prioritas tinggi atas `IDOR_BLOCKED`, `HMAC_MISMATCH`, `BREAK_GLASS`, dan `QUARANTINE_FASKES`.
   - **Jalur Loki (Ringan)**: Pasang Promtail/Alloy di `docker-compose.override.yml` untuk mengirim `stdout` container `app` & `gateway` ke Loki + dashboard alert Grafana.

---

## 4. Urutan Prioritas Eksekusi (Bila Diputuskan untuk Diimplementasikan)

| Gelombang | Item Prioritas | Risiko Teratasi | Dampak ke Alur Demo |
| :---: | :--- | :--- | :--- |
| **Gelombang 1 (Quick Wins)** | Cek encounter/grant + hapus fallback `"FAS-01"` di `outbox-sync-service.ts`; token sesi 256-bit + hash SHA-256 + *Fail-Closed* `sessionStore.ts`; batas 5x gagal PIN `assign-dpjp`; cek `VERIFIED` di guard klinis; hapus `encryptionKeyHex` dari `localStorage` | `P0`/`P1` A01 & A07 | Rendah (tidak mengubah UX utama, kompatibel dengan demo) |
| **Gelombang 2 (Tahap B)** | CSP Nonce di `proxy.ts`; hapus plaintext `diagnosisShort`/`vitalSignsTrend` (`P-07`); MFA `nakes`/`staf`/`admin` (`P-08b`); hash-chain `security_audit_logs`; auto-wipe IndexedDB + idle timeout | `P0`/`P1`/`P2` A02, A05, A07, A09 | Menengah (memerlukan pembaruan migrasi DB & alur UI login/decrypt) |
| **Gelombang 3 (Tahap C & Opsional)** | Key Wrapping `Argon2id`/`PBKDF2` + ECDH/X25519 (`P-10`); TLS 1.3 + Redis rate limiter; integrasi SIEM eksternal hybrid (**Wazuh** / **Grafana Loki** — `SIEM-OPT`) | True Zero-Knowledge & Out-of-Band SIEM | Tinggi (perubahan skema kunci & infrastruktur container/VM) |

---

## 5. Celah Industri Tambahan (7-Layer *Defense-in-Depth* Checklist)

Bagian ini melengkapi 6 temuan inti di Bagian 1 dengan 4 aspek standar produksi industri (*enterprise readiness*) yang kerap terlewat di luar jalur fungsional utama:

### 5.1 Batas Ukuran Request/Upload, Validasi *Magic Bytes*, & Strip EXIF (Lapisan 1 & 4)
- **Kondisi Saat Ini & Apa yang Bisa Terjadi**: `docker/nginx-unprivileged.conf` dan Route Handlers belum menegakkan batas ukuran body eksplisit (`client_max_body_size` / batas byte JSON & lampiran), serta unggahan foto KTP/STR/citra medis belum memvalidasi *magic bytes* biner dan belum menghapus metadata EXIF. Penyerang dapat mengirim payload ratusan MB untuk memicu OOM (*Payload DoS*), menyamarkan file berbahaya (mis. SVG/HTML) dengan ekstensi `.png`/`.jpg`, atau mengekspos koordinat GPS rumah pasien dari EXIF foto KTP.
- **Rencana Perubahan**: Tetapkan `client_max_body_size` ketat di Nginx (`10m` untuk lampiran medis, `1m` untuk API JSON), periksa *magic bytes* biner file (JPEG/PNG/PDF asli), hapus metadata EXIF via kanvas/server sebelum penyimpanan, dan tegakkan pemeriksaan header `Origin`/`Host` untuk mutasi API.
- **Alasan Perubahan**: Menutup celah **OWASP ASVS V12 (Files & Resources)**, mencegah *Memory Exhaustion DoS*, dan melindungi privasi lokasi pasien (**UU PDP**).
- **Hasil dari Perubahan**: Upload palsu/berukuran raksasa ditolak sebelum membebani RAM Node.js dan foto identitas bebas metadata lokasi sensitif.

### 5.2 Mitigasi *Race Condition* (TOCTOU) pada Kuota & Transaksi Kunjungan (Lapisan 3)
- **Kondisi Saat Ini & Apa yang Bisa Terjadi**: Pemeriksaan kuota dokter harian atau status antrean yang dilakukan terpisah sebelum `INSERT`/`UPDATE` dapat ditembus bila dua request masuk pada milidetik yang sama (*Time-of-Check to Time-of-Use*), menyebabkan kelebihan kuota atau duplikasi aksi check-in/booking.
- **Rencana Perubahan**: Gunakan transaksi atomik PostgreSQL dengan *row-level locking* (`SELECT ... FOR UPDATE`) atau *unique constraint* komposit pada tabel transaksi kritis (`appointments`, `active_encounters`, `referrals`).
- **Alasan Perubahan**: Menjaga konsistensi bisnis di bawah konkurensi tinggi (**OWASP API6:2023 — Unrestricted Access to Sensitive Business Flows**).
- **Hasil dari Perubahan**: Kuota dokter dan transisi status antrean tetap konsisten secara ACID walau terjadi request konkuren simultan.

### 5.3 Siklus Hidup Akun Penuh (*Revoke All Sessions*) & *No Sensitive Data in Logs* (Lapisan 2 & 6)
- **Kondisi Saat Ini & Apa yang Bisa Terjadi**: Saat akun di-`SUSPENDED`/diubah kata sandinya, sesi aktif lama pada perangkat lain harus dipastikan seluruhnya dicabut di tabel `sessions`; selain itu, pencatatan `console.error`/`console.warn` yang tidak tersaring berisiko mencetak NIK, cookie token, atau field sensitif ke stdout/log server.
- **Rencana Perubahan**: Tambahkan operasi `revokeAllUserSessions(userId)` otomatis saat perubahan kata sandi, perubahan peran, atau status `SUSPENDED`/`REJECTED`; terapkan *log redaction* terpusat (sensor otomatis `password`, `token`, `cookie`, `encryptionKeyHex`, dan masking NIK) sebelum menulis ke stdout/SIEM; sertakan pula kebijakan backup terenkripsi 3-2-1 + *restore drill* berkala.
- **Alasan Perubahan**: Memenuhi **OWASP ASVS V3.3 (Session Termination)** dan **V7.1 (Log Content Requirements)** agar kebocoran log tidak berubah menjadi kebocoran kredensial.
- **Hasil dari Perubahan**: Kompromi satu perangkat langsung terputus total saat akun dikunci/ganti sandi, dan log operasional aman dikirim ke kolektor eksternal tanpa membocorkan rahasia/PII.

### 5.4 Otomatisasi DevSecOps CI/CD & Pencegahan Kebocoran Rahasia Git (Lapisan 7)
- **Kondisi Saat Ini & Apa yang Bisa Terjadi**: Pemindaian Trivy (`0 CVE`) dan verifikasi hardening saat ini masih dijalankan manual. CVE baru pada dependensi Node.js/Alpine dapat muncul setiap minggu, dan human error berisiko mendorong berkas `.env` atau API key ke Git.
- **Rencana Perubahan**: Tambahkan `.github/workflows/ci.yml` (`P-13`) berisi gerbang otomatis pada setiap Pull Request: `tsc`, `eslint`, `vitest`, **Gitleaks** (*secret scanning*), **Semgrep / CodeQL** (SAST), **Trivy** (`--exit-code 1 --severity CRITICAL,HIGH`), pembuatan SBOM CycloneDX otomatis, serta Dependabot/Renovate.
- **Alasan Perubahan**: Mengubah keamanan dari audit manual sekali jalan menjadi kontrol berkelanjutan (*Continuous Security Assurance*) sesuai praktik standar industri.
- **Hasil dari Perubahan**: Regresi keamanan, kebocoran *secret*, dan CVE kritis baru otomatis diblokir sebelum kode masuk ke branch utama.
