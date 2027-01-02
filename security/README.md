# Indeks Artefak Keamanan (`security/`) — JagaMedis

Direktori ini menyimpan seluruh bukti nyata keamanan sistem, hasil pemindaian, kebijakan, mesin deteksi SIEM, laporan asesmen kerentanan (CVSS v4.0), retest Sebelum vs Sesudah, dan playbook respons insiden untuk lintas rilis KKS (`sec-0.1`, `sec-0.2`, `sec-0.3`, dan Final Project `v1.0`).

> **Catatan**: Pertahankan berkas bukti `sec-0.2` dan `sec-0.3` tetap utuh karena diverifikasi langsung oleh `./scripts/verify-hardening.sh`.

## Daftar Artefak Utama

| Berkas / Direktori | Cakupan | Deskripsi Singkat |
|---|---|---|
| `access-tests.md` | `sec-0.2` | Bukti 20 uji akses RBAC & Anti-BOLA seimbang (`10` positif vs `10` negatif) |
| `lynis-before.txt`, `lynis-after.txt` | `sec-0.2` | Audit hardening host VM Ubuntu 22.04 LTS (skor Lynis `58 -> 75`) |
| `image-scan-before.txt`, `image-scan-after.txt`, `sbom.cdx.json` | `sec-0.2` | Pemindaian kerentanan Trivy image kontainer (`642 -> 0` CVE) & CycloneDX 1.7 SBOM (`237` komponen) |
| `tls-check.txt`, `scan-after.txt`, `port-scan-check.txt`, `firewall-rules.md` | `sec-0.3` / `v1.0` | Bukti TLS 1.2/1.3 + HSTS, `proxy_hide_header` anti-duplikasi, & segmentasi port internal |
| `gitleaks.json`, `secrets-scan.txt`, `secrets.md` | `sec-0.3` / `v1.0` | Audit kebocoran rahasia riwayat Git (`59` commits, `0` leaks pada `2 Jan 2027`) |
| `backup-restore.md`, `bcp.md`, `data-classification.md` | `sec-0.3` / `v1.0` | Klasifikasi data, target BCP RTO/RPO, & uji restore PostgreSQL terbaru (`RTO 1s`, `2 Jan 2027`) |
| `detection/`, `alerts-analysis.md` | `sec-0.3` / `v1.0` | Mesin deteksi SIEM 4 aturan (`evaluate-logs.mjs`: `TP=4, FP=0, Precision=100%`) & `simulate-attacks.sh` |
| `playbooks/PB-01..03.md`, `tabletop-report.md` | `sec-0.3` | 3 playbook respons insiden (Peran, Decision Points, RTO/RPO) & laporan simulasi tabletop |
| `attack-scenarios.md` | **`v1.0` (Fase 4)** | 3 skenario serangan lengkap (`ATK-01..03`) dipetakan ke Tactic & Technique MITRE ATT&CK |
| `pentest-scope-authorization.md` | **`v1.0` (Fase 4)** | Izin tertulis & ruang lingkup uji penetrasi terbatas (*gray-box*) |
| `vulnerability-assessment.md` | **`v1.0` (Fase 4)** | Laporan asesmen kerentanan awal (*Sebelum Perbaikan*) dengan 4 temuan aktif + 3 residual risk & skor **CVSS v4.0** |
| `retest-and-control-effectiveness.md` | **`v1.0` (Fase 4)** | Perbandingan **Sebelum vs Sesudah** (*Retest* `VULN-01..04` ditutup), bukti uji ulang `v1.0`, & matriks `Risiko -> Kontrol -> Bukti` |
| `security-policy.md` | **`v1.0` (Fase 4)** | Kebijakan Keamanan Informasi Terpadu (8 pasal terhubung ke bukti) + Rencana Perbaikan Berprioritas (`REM-01..05`) |
| `pentest/` | **`v1.0` (Fase 4)** | Log keluaran mentah nyata `2 Jan 2027` (`before-assessment`, `after-retest`, `backup-restore`, `npm-audit`, `siem-self-test`) |
