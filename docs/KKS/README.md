# Dokumentasi Mata Kuliah Keamanan dan Komputasi Siber (KKS) — JagaMedis

Direktori ini menghimpun seluruh artefak desain keamanan, pemodelan ancaman, register risiko, laporan pengujian riil, dan panduan demonstrasi untuk mata kuliah **Keamanan dan Komputasi Siber (KKS)** pada produk **JagaMedis** (`v0.3.5`, sebelumnya Resilio-Health).

---

## 1. Peta Artefak KKS per Tugas & Penanda Rilis

| Tahap Penugasan | Penanda Git | Lokasi Berkas Utama | Ringkasan Cakupan |
| :--- | :---: | :--- | :--- |
| **Tugas 1 — Analisis Ancaman & Risiko** *(Sub-CPMK 1)* | `sec-0.1` | [`docs/KKS/Security/`](./Security/) | 1. [asset-inventory.md](./Security/asset-inventory.md) — 14 aset sistem (`AST-01`..`AST-14`) sesuai 17 model Prisma aktual dengan penanda 8 aset terproteksi kriptografi.<br>2. [dfd.md](./Security/dfd.md) — DFD Level 1 ber-ID (`EXT-01..04`, `PRC-01..10`, `DS-01..05`, `DF-01..18`) dengan 4 *Trust Boundaries* (`TB-1`..`TB-4`) termasuk reverse proxy non-root.<br>3. [threat-model.md](./Security/threat-model.md) — 16 ancaman STRIDE spesifik produk (`THR-01`..`THR-16`) lengkap dengan penilaian $L \times I$ per ancaman.<br>4. [risk-register.md](./Security/risk-register.md) — 5 Risiko Prioritas Terpilih (`RSK-01` s.d. `RSK-05`), mekanisme penurunan $L$/$I$, pemetaan ke Tugas 2 & Tugas 3, serta risiko sekunder (`RSK-06`..`RSK-10`). |
| **Kebijakan & Ringkasan Keamanan** | Lintas Milestone | [`docs/KKS/Security/`](./Security/) | - [secure-by-design.md](./Security/secure-by-design.md) — **8 Pilar *Secure by Design* JagaMedis** lengkap dengan diagram alur Mermaid, penjelasan teknis, bukti berkas implementasi, standar acuan, dan matriks keterlacakan.<br>- [keamanan.md](./Security/keamanan.md) — Matriks kontrol akses RBAC 4-peran, pemetaan OWASP API Security Top 10 (2023), protokol darurat *Break-Glass*, dan perlindungan visual e-KYC.<br>- [THREAT_MODEL.md](./Security/THREAT_MODEL.md) — Ringkasan eksekutif model ancaman & 5 risiko prioritas (`RSK-01`..`RSK-05`).<br>- Lampiran visual: [DFDImage.png](./Security/DFDImage.png) & [dataflowmatrix.png](./Security/dataflowmatrix.png). |
| **Tugas 2 — Kontrol Akses, Hardening VM & Container, Scan Trivy & SBOM** *(Sub-CPMK 3)* | `sec-0.2` | [`docs/KKS/Tugas2/`](./Tugas2/) & [`security/`](../../security/) | - [LaporanTugas2_KKS.md](./Tugas2/LaporanTugas2_KKS.md) — Laporan lengkap hasil pengujian riil (20/20 uji RBAC/BOLA seimbang, Bcrypt `$2b$10$` riil PostgreSQL, VM Ubuntu 22.04 LTS nyata via Lima dengan `sshd -T` `no`/`no` & Lynis `58 -> 75`, container non-root tanpa publikasi port `app`/`db`, Trivy `642 [13 CRITICAL] -> 0`, SBOM CycloneDX 1.7 `237` komponen, serta penjelasan perbedaan VM vs Docker).<br>- [PANDUAN_UJI_DAN_DEMO.md](./Tugas2/PANDUAN_UJI_DAN_DEMO.md) — Panduan reproduksi & demonstrasi 5 menit bagi penguji.<br>- [PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md](./PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md) — Referensi mandiri konsep VM vs Docker serta alur deployment *staging* & *rilis* dari nol hingga HTTPS aktif.<br>- Artefak bukti mentah di root `security/` (terverifikasi otomatis oleh `./scripts/verify-hardening.sh`). |
| **Tugas 3 — TLS 1.2/1.3, Secrets/Backup, SIEM UTC, Deteksi, IR/BCP & Risiko** *(Sub-CPMK 4 & 5)* | `sec-0.3` | [`docs/KKS/Tugas3/LaporanTugas3_KKS.md`](./Tugas3/LaporanTugas3_KKS.md) & [`security/`](../../security/) | - Reverse proxy non-root **HTTPS TLS 1.2/1.3 + HSTS** (`gateway:8443`), skrip lokal `generate-local-tls.sh`, `backup-restore-test.sh`, & `collect-kks-tugas3-evidence.sh`.<br>- Emitter SIEM JSON UTC (`lib/audit/siem-emitter.ts`) + mesin deteksi 4 aturan (`security/detection/evaluate-logs.mjs` — FP `2 -> 0`, Precision `100%`) + `simulate-attacks.sh`.<br>- Dokumen `security/{firewall-rules,data-classification,secrets,backup-restore,alerts-analysis,bcp,tabletop-report}.md`, 3 playbook `security/playbooks/PB-01..03.md`, serta Evaluasi Risiko Prioritas Sebelum vs Sesudah (`RSK-01`..`RSK-05`). |

---

## 2. Pembagian Direktori Dokumentasi per Mata Kuliah

- **Pengembangan Aplikasi Web (PAW)**: `docs/PAW/` (`kebutuhan.md`, `arsitektur.md`, `database.md`, `rest_api_v1.md`) & `docs/Tugas2/PAW/`
- **Keamanan dan Komputasi Siber (KKS)**: `docs/KKS/Security/` (Tugas 1 & kebijakan keamanan), `docs/KKS/Tugas2/` (Laporan & Panduan Demo Tugas 2), & `security/` (artefak mentah verifikasi skrip hardening)
- **Kriptografi**: `docs/cryptography/` (`CRYPTO_SPEC.md`) & `docs/Tugas2/Kriptografi/`
- **Lintas Mata Kuliah**: `docs/standar/` (Matriks 36 Standar Acuan), `docs/sop/` (Simulasi & 7 SOP), `docs/audit/` (Laporan Audit), & `docs/keterlacakan.md`
