# Indeks Artefak Keamanan (`security/`) — JagaMedis

Direktori ini menyimpan seluruh bukti nyata keamanan sistem, hasil pemindaian, kebijakan, mesin deteksi SIEM, dan skenario respons insiden untuk lintas rilis KKS (`sec-0.1`, `sec-0.2`, `sec-0.3`, dan Final Project `v1.0`).

> **Catatan**: Pertahankan struktur direktori ini tetap utuh karena diverifikasi langsung oleh `./scripts/verify-hardening.sh`.

## Daftar Artefak Utama

| Berkas / Direktori | Cakupan | Deskripsi Singkat |
|---|---|---|
| `lynis-before.txt`, `lynis-after.txt` | `sec-0.2` | Audit hardening host VM Ubuntu 22.04 LTS (skor Lynis `58 -> 75`) |
| `trivy-before.txt`, `trivy-after.txt`, `sbom.cdx.json` | `sec-0.2` | Pemindaian kerentanan image kontainer (`642 -> 0` CVE) & CycloneDX 1.7 SBOM |
| `tls-check.txt`, `scan-after.txt`, `port-scan-check.txt` | `sec-0.3` | Bukti TLS 1.2/1.3 + HSTS, penolakan TLS 1.0/1.1, & segmentasi port internal |
| `gitleaks.json`, `secrets-scan.txt` | `sec-0.3` | Audit kebocoran rahasia riwayat Git (`0` leaks pada seluruh commit) |
| `backup-restore-log.txt`, `backup-recovery-plan.md` | `sec-0.3` | Bukti uji restore PostgreSQL beserta target RTO/RPO |
| `detection/` | `sec-0.3` | Mesin deteksi SIEM 4 aturan (`evaluate-logs.mjs`), aturan deteksi, & simulasi serangan |
| `incident-response/` | `sec-0.3` | Playbook respons insiden (`PB-01..03`) & laporan simulasi tabletop |
| `final-v1/` *(Fase 1–4)* | `v1.0` | Pemetaan MITRE ATT&CK, laporan uji penetrasi terbatas (CVSS), kebijakan keamanan, & bukti uji ulang rilis `v1.0` |
