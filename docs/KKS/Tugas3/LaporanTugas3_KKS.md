# Laporan Tugas 3 Keamanan Komputasi dan Siber (KKS — `sec-0.3`)

**Produk**: JagaMedis HIS (Cryptographic Offline-First Hospital Information System)
**Capaian**: Sub-CPMK 4 & 5 — Keamanan Jaringan & Data (TLS 1.2/1.3, Secrets, Backup/Restore), Deteksi & Monitoring SIEM (UTC JSON + Tuning Rules), Incident Response & BCP, serta Evaluasi Risiko Prioritas Sebelum vs Sesudah Hardening.
**Tag Target**: `sec-0.3` (disinkronkan dengan `v0.3` PAW & Kriptografi).

---

## 1. Ringkasan Implementasi 4 Pilar Tugas 3 KKS

1. **Pilar 1 — Keamanan Jaringan & Enkripsi Transit (`security/firewall-rules.md`)**:
   - Reverse proxy non-root `gateway` (`nginxinc/nginx-unprivileged:alpine`, UID 101) pada [`docker/nginx-unprivileged.conf`](../../../docker/nginx-unprivileged.conf) kini mengaktifkan **HTTPS TLS 1.2 & TLS 1.3** pada `127.0.0.1:8443` dengan cipher ECDHE AEAD, header **HSTS (`max-age=31536000; includeSubDomains`)**, `client_max_body_size 10m`, dan pengalihan otomatis `301` dari port `8080` (kecuali `/api/health`).
   - Container `app` (port 3000) dan `db` (port 5432) tetap **tidak dipublikasikan** ke host (`expose:` internal only), berjalan non-root dengan `cap_drop: ALL` & `no-new-privileges:true`.
   - Skrip pembangkitan sertifikat lokal SAN tersedia di [`scripts/generate-local-tls.sh`](../../../scripts/generate-local-tls.sh).
2. **Pilar 2 — Klasifikasi Data, Manajemen Rahasia, & Backup–Restore (`security/data-classification.md`, `security/secrets.md`, `security/backup-restore.md`)**:
   - Klasifikasi 4 tingkat data sesuai UU PDP No. 27/2022 & Permenkes No. 24/2022.
   - Seluruh rahasia (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `SIGNING_KEY_WRAP_SECRET`, `.certs/`) dikecualikan dari Git & Docker context.
   - Skrip uji backup & restore terotomatisasi tersedia di [`scripts/backup-restore-test.sh`](../../../scripts/backup-restore-test.sh) dengan verifikasi checksum SHA-256 dan perbandingan jumlah baris 5 tabel kritis.
3. **Pilar 3 — Logging UTC, Aturan Deteksi SIEM, & Simulasi Serangan (`lib/audit/siem-emitter.ts`, `security/detection/`, `security/alerts-analysis.md`)**:
   - Emitter JSON 1-baris UTC ISO-8601 dengan redaksi otomatis rahasia terhubung ke `features/auth/guard.ts` dan `lib/audit-log.ts`.
   - 4 aturan deteksi (`RULE-01`..`RULE-04`) diuji lewat `node security/detection/evaluate-logs.mjs --self-test`: **Pre-Tuning** `TP=4, FP=2 (Precision 67%)` -> **Post-Tuning** `TP=4, FP=0 (Precision 100%)`.
   - Skrip simulasi serangan terulang tersedia di [`security/detection/simulate-attacks.sh`](../../../security/detection/simulate-attacks.sh).
4. **Pilar 4 — Incident Response Playbooks, BCP (RTO/RPO), & Tabletop Report**:
   - 3 Playbook operasional: [`PB-01` (Ransomware Kill-Switch)](../../../security/playbooks/PB-01-ransomware-kill-switch.md), [`PB-02` (Brute-Force & BOLA/IDOR)](../../../security/playbooks/PB-02-bola-idor-and-brute-force.md), dan [`PB-03` (HMAC/Ed25519 Tamper & Key Compromise)](../../../security/playbooks/PB-03-hmac-tamper-and-key-compromise.md).
   - Target BCP terdokumentasi di [`security/bcp.md`](../../../security/bcp.md) (`RTO <= 15 menit`, `RPO <= 24 jam`, PWA offline `RTO = 0 detik`) dan diuji melalui [`security/tabletop-report.md`](../../../security/tabletop-report.md) (3 temuan celah konkret `GAP-01`..`GAP-03`).

---

## 2. Evaluasi Risiko Prioritas: Sebelum vs Sesudah Hardening (20% Bobot Rubrik)

Mengacu langsung pada Register Risiko `sec-0.1` ([`docs/KKS/Security/risk-register.md`](../Security/risk-register.md)) untuk 5 risiko prioritas tertinggi (`RSK-01`..`RSK-05`):

| ID Risiko | Deskripsi Risiko Awal (`sec-0.1`) | Skor Sebelum (`L x I`) | Kontrol Hardening Diterapkan (`sec-0.2` & `sec-0.3`) | Skor Sesudah (`L x I`) | Risiko Residual & Rencana Lanjutan |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **RSK-01** | Kebocoran/Akses RME Lintas Pasien (*BOLA/IDOR*) pada API & Server Action | **20** (`4 x 5`, *Critical*) | Otorisasi server-side 100% (`requireSession`, `requireApiSession`, `lib/dal.ts`, `cakupanItem`), 20/20 uji RBAC/Anti-BOLA lulus, log `IDOR_BLOCKED` otomatis, & aturan deteksi `RULE-02` + `PB-02`. | **5** (`1 x 5`, *Low-Med*) | Kesalahan konfigurasi grant oleh pengguna sendiri; dimitigasi notifikasi audit pasien & 1-Click Revoke. |
| **RSK-02** | Kebocoran Kunci & Sesi pada Lapisan Transport, Host, atau Kontainer | **20** (`4 x 5`, *Critical*) | Cookie `HttpOnly` Better Auth TTL 4 jam, TLS 1.2/1.3 + HSTS pada `gateway:8443`, `app`/`db` tanpa port host, container non-root `cap_drop: ALL`, Trivy `0` CVE, Lynis VM `58 -> 75`, & Key Wrapping `Ed25519` (`KEK`). | **8** (`2 x 4`, *Medium*) | `patients.encryption_key_hex` masih dimuat ke memori JS browser terotorisasi saat dekripsi RME; ditargetkan di `v1.0` (`P-10` WebAuthn/Passphrase Key Wrapping). |
| **RSK-03** | Pemalsuan & Manipulasi Integritas RME / Surat Rujukan Lintas Faskes | **16** (`4 x 4`, *High*) | Enkripsi AEAD `HKDF-SHA256` + `AES-256-GCM` + `AAD` + Web Crypto `HMAC-SHA256` (Fail-Closed), tanda tangan digital asimetris **`Ed25519` (RFC 8032)** + siklus hidup kunci (`ROTATED`/`COMPROMISED`), serta alert `RULE-03` + `PB-03`. | **4** (`1 x 4`, *Low*) | Stempel waktu `signed_at` masih memakai jam server lokal (`GAP-02`); ditingkatkan ke RFC 3161 TSA di `v1.0`. |
| **RSK-04** | Penyebaran Ransomware atau Serangan Brute-Force yang Menghentikan Layanan Klinis | **15** (`3 x 5`, *High*) | Faskes Kill-Switch (`QUARANTINED`), sliding-window rate limit (`HTTP 429` + `Retry-After`), `RULE-01` & `RULE-04`, `PB-01`, PWA *Offline-First* (`RTO = 0s`), & skrip backup/restore terverifikasi SHA-256 (`RTO <= 15m`). | **6** (`2 x 3`, *Low-Med*) | Belum ada pemblokiran IP otomatis berbasis Wazuh active-response (`GAP-01`/`GAP-03`); masuk backlog produksi. |
| **RSK-05** | Kebocoran Rahasia Aplikasi/DB melalui Repositori Git, Image Docker, atau Log | **15** (`3 x 5`, *High*) | Zero hardcoded secret (`${POSTGRES_PASSWORD:?}`), `.gitignore` + `.dockerignore` mengecualikan `.env*`/`.certs/`/`backups/`/`logs/`, redaksi otomatis di `siem-emitter.ts`, CycloneDX SBOM (`237` komponen), & audit `collect-kks-tugas3-evidence.sh`. | **4** (`1 x 4`, *Low*) | Risiko human error saat operasional lokal; dicegah dengan pre-commit / CI secret scanning (`P-13`). |

---

## 3. Bukti Pengumpulan Lokal & Panduan Demo 5 Menit

Jalankan pada terminal host lokal untuk mengisi bukti lingkungan nyata:
```bash
# 1. Bangkitkan sertifikat TLS lokal & nyalakan stack Docker hardened
./scripts/generate-local-tls.sh
docker compose up -d --build

# 2. Kumpulkan bukti TLS 1.2/1.3 + HSTS, port scan, audit rahasia, & self-test SIEM
./scripts/collect-kks-tugas3-evidence.sh

# 3. Jalankan uji backup & restore PostgreSQL (mengukur RTO aktual)
./scripts/backup-restore-test.sh

# 4. Jalankan simulasi serangan terkontrol & verifikasi 5 pilar sec-0.2
./security/detection/simulate-attacks.sh
./scripts/verify-hardening.sh
```

**Alur Demo 5 Menit**:
1. *(Menit 1)* Tunjukkan `curl -skI https://127.0.0.1:8443/api/health` (TLS 1.3 + HSTS) dan `security/port-scan-check.txt` (`3000`/`5432` tertutup).
2. *(Menit 2)* Jalankan `node security/detection/evaluate-logs.mjs --self-test` memperlihatkan penurunan FP `2 -> 0` (Precision `67% -> 100%`).
3. *(Menit 3)* Tunjukkan verifikasi tanda tangan `Ed25519` & rotasi/kompromi kunci di `/nakes/kunci-digital` serta catatan SIEM di `/admin/siem-monitor`.
4. *(Menit 4)* Tunjukkan hasil uji restore DB (`security/backup-restore.md`) dan `PB-01`/`PB-03` + `security/tabletop-report.md`.
5. *(Menit 5)* Paparkan tabel Risiko Sebelum vs Sesudah (`RSK-01`..`RSK-05`) dan celah lanjutan (`GAP-01`..`GAP-03`).
