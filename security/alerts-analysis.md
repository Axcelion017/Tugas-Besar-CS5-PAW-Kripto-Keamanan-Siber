# Analisis Peringatan (Alerts Analysis) & Tuning Deteksi SIEM — JagaMedis (`sec-0.3`)

## 1. Sumber Log & Sinkronisasi Waktu
Seluruh komponen JagaMedis memancarkan log terstruktur JSON 1-baris tersinkronisasi **UTC ISO-8601 (`Z`)**:
- **Aplikasi Next.js (`lib/audit/siem-emitter.ts`)**: Dipanggil otomatis oleh `recordSecurityAuditBestEffort()` (`features/auth/guard.ts`) dan `catatKejadian()` (`lib/audit-log.ts`) dengan redaksi otomatis kata sandi, token, kunci 64-hex, dan PEM privat.
- **Reverse Proxy Gateway (`docker/nginx-unprivileged.conf`)**: Format `jagamedis_utc_json` mencatat `$time_iso8601`, `remoteAddr`, `method`, `uri`, `status`, `sslProtocol`, dan `sslCipher`.
- **Database Forensik (`security_audit_logs`)**: Dapat diekspor oleh Admin melalui `GET /api/v1/audit-logs` lengkap dengan `integrityDigestSha256`.

## 2. Daftar 4 Aturan Deteksi (`security/detection/rules.json`)

| ID Aturan | Nama Aturan | Pemetaan MITRE / OWASP | Aksi Pemicu | Ambang Pre-Tuning | Ambang Post-Tuning | Playbook Terkait |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RULE-01** | Authentication Brute-Force Burst | MITRE T1110 / OWASP A07:2025 | `LOGIN_FAILED`, `LOGIN_GAGAL`, `BATAS_LAJU_TERLAMPAUI` per `ipAddress` / 60s | `>= 2` | `>= 5` | [`PB-02`](./playbooks/PB-02-bola-idor-and-brute-force.md) |
| **RULE-02** | BOLA / IDOR Cross-Patient Enumeration | MITRE T1087 / OWASP A01:2025 | `IDOR_BLOCKED`, `AKSES_DITOLAK`, `ESKALASI_DITOLAK` per `actorId` / 120s | `>= 1` | `>= 3` | [`PB-02`](./playbooks/PB-02-bola-idor-and-brute-force.md) |
| **RULE-03** | Cryptographic Integrity / Signature Tampering | MITRE T1565 / OWASP A08:2025 | `HMAC_MISMATCH`, `SIGNATURE_INVALID` per `targetResource` / 300s | `>= 1` | `>= 1` (Zero-Tolerance) | [`PB-03`](./playbooks/PB-03-hmac-tamper-and-key-compromise.md) |
| **RULE-04** | High-Impact Clinical Override & Key Compromise | MITRE T1078 / T1486 | `BREAK_GLASS_ACCESS`, `QUARANTINE_FASKES`, `KEY_REVOKED` per `actorId` / 300s | `>= 1` | `>= 1` (Zero-Tolerance) | [`PB-01`](./playbooks/PB-01-ransomware-kill-switch.md) |

## 3. Hasil Evaluasi Nyata Pre-Tuning vs Post-Tuning

Dieksekusi melalui `node security/detection/evaluate-logs.mjs --self-test` atas 14 peristiwa UTC pada [`security/detection/sample-events.jsonl`](./detection/sample-events.jsonl):

```text
Pre-Tuning  : total=6 | TP=4 | FP=2 | Precision=67%
Post-Tuning : total=4 | TP=4 | FP=0 | Precision=100%

Alerts (Post-Tuning):
  [HIGH]     RULE-01 (Authentication Brute-Force Burst)               | key=198.51.100.77             | count=5 | TRUE_POSITIVE | 2026-12-17T08:10:15.000Z
  [CRITICAL] RULE-02 (BOLA / IDOR Cross-Patient Enumeration)          | key=P-102                     | count=3 | TRUE_POSITIVE | 2026-12-17T08:12:14.000Z
  [CRITICAL] RULE-03 (Cryptographic Integrity or Signature Tampering) | key=/api/v1/referrals/REF-... | count=1 | TRUE_POSITIVE | 2026-12-17T08:15:00.000Z
  [CRITICAL] RULE-04 (High-Impact Clinical Override & Key Compromise) | key=ADM-01                    | count=1 | TRUE_POSITIVE | 2026-12-17T08:16:30.000Z
```

### Analisis False Positive yang Dihilangkan melalui Tuning
1. **FP-1 (`RULE-01` Pre-Tuning)**: Staf (`suster_maya`, IP `10.10.1.22`) salah ketik sandi 2 kali dalam 15 detik lalu berhasil masuk di percobaan ke-3. Menaikkan ambang menjadi `>= 5` dalam 60 detik (selaras dengan `rateLimit.ts` & HTTP 429) menghapus FP ini tanpa kehilangan deteksi serangan brute-force 5x dari IP `198.51.100.77`.
2. **FP-2 (`RULE-02` Pre-Tuning)**: Dokter (`DOC-02`) memicu 1x `IDOR_BLOCKED` akibat klik tab lama sesaat setelah pasien mencabut consent. Menaikkan ambang korelasi ke `>= 3` dalam 120 detik tetap menangkap enumerasi BOLA (`P-102` mengakses `REC-001`, `REC-002`, `REC-003`) dengan presisi 100%, sementara kejadian tunggal tetap tersimpan permanen di `security_audit_logs` untuk audit.
