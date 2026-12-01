# Dokumentasi Mata Kuliah Keamanan dan Komputasi Siber (KKS) — JagaMedis

Direktori ini menghimpun seluruh artefak desain keamanan, pemodelan ancaman, register risiko, dan rujukan kebijakan keamanan untuk mata kuliah **Keamanan dan Komputasi Siber (KKS)** pada produk **JagaMedis** (`v0.3.5`, sebelumnya Resilio-Health).

---

## 1. Peta Artefak KKS per Tugas & Penanda Rilis

| Tahap Penugasan | Penanda Git | Lokasi Berkas Utama | Ringkasan Cakupan |
| :--- | :---: | :--- | :--- |
| **Tugas 1 — Analisis Ancaman & Risiko** *(Sub-CPMK 1)* | `sec-0.1` | [`docs/KKS/Security/`](./Security/) | 1. [asset-inventory.md](./Security/asset-inventory.md) — 14 aset sistem (`AST-01`..`AST-14`) dengan klasifikasi 4 tingkat & penanda 8 aset terproteksi kriptografi.<br>2. [dfd.md](./Security/dfd.md) — DFD Level 1 ber-ID (`EXT-01..04`, `PRC-01..10`, `DS-01..05`, `DF-01..18`) dengan 4 *Trust Boundaries* (`TB-1`..`TB-4`).<br>3. [threat-model.md](./Security/threat-model.md) — 16 ancaman STRIDE spesifik produk (`THR-01`..`THR-16`) lengkap dengan penilaian $L \times I$ per ancaman.<br>4. [risk-register.md](./Security/risk-register.md) — 5 Risiko Prioritas Terpilih (`RSK-03`, `RSK-01`, `RSK-02`, `RSK-11`, `RSK-04`), analisis penurunan $L$/$I$, pemetaan ke Tugas 2 & Tugas 3, serta risiko sekunder. |
| **Kebijakan & Ringkasan Keamanan** | Lintas Milestone | [`docs/KKS/Security/`](./Security/) | - [keamanan.md](./Security/keamanan.md) — Matriks kontrol akses RBAC 4-peran, pemetaan OWASP API Security Top 10 (2023), protokol darurat *Break-Glass*, dan perlindungan visual e-KYC.<br>- [THREAT_MODEL.md](./Security/THREAT_MODEL.md) — Ringkasan eksekutif model ancaman & 5 risiko prioritas.<br>- Lampiran visual: [DFDImage.png](./Security/DFDImage.png) & [dataflowmatrix.png](./Security/dataflowmatrix.png). |
| **Tugas 2 — Kontrol Akses, Hardening, Scan & SBOM** *(Sub-CPMK 3)* | `sec-0.2` | [`docs/Tugas2/KKS/`](../Tugas2/KKS/) & [`security/`](../../security/) | - [LaporanTugas2_KKS.md](../Tugas2/KKS/LaporanTugas2_KKS.md) — Laporan lengkap RBAC + 8 uji akses seimbang, *slow hashing* Bcrypt, hardening OS (Lynis 74) & container (`USER node`, `cap_drop: ALL`, isolasi port DB `5432`), Trivy 0 Critical, & SBOM CycloneDX.<br>- Catatan: direktori root `security/` tetap dipertahankan di lokasi semula karena diverifikasi langsung oleh `./scripts/verify-hardening.sh`. |
| **Tugas 3 & Final Project — Monitoring Insiden & Kesiapan Produksi** | `sec-0.3` / `v1.0` | Kode & Uji Terintegrasi | - SIEM Live Monitor (`app/(dashboard)/admin/siem-monitor/page.tsx`), Kotak Masuk Audit Pasien (`app/(dashboard)/pasien/audit-log/page.tsx`), *Rate Limiting* `HTTP 429` & Anti-Enumerasi `CWE-204` (`lib/auth/rateLimit.ts`), *Faskes Kill-Switch* `HTTP 423`, serta 6 OWASP Security Headers (`next.config.ts`). |

---

## 2. Pembagian Direktori Dokumentasi per Mata Kuliah

- **Pengembangan Aplikasi Web (PAW)**: `docs/PAW/` (`kebutuhan.md`, `arsitektur.md`, `database.md`, `rest_api_v1.md`) & `docs/Tugas2/PAW/`
- **Keamanan dan Komputasi Siber (KKS)**: `docs/KKS/Security/` (Tugas 1 & kebijakan keamanan), `docs/Tugas2/KKS/` (Laporan Tugas 2), & `security/` (artefak verifikasi skrip hardening)
- **Kriptografi**: `docs/cryptography/` (`CRYPTO_SPEC.md`) & `docs/Tugas2/Kriptografi/`
- **Lintas Mata Kuliah**: `docs/standar/` (Matriks 30 Standar Acuan), `docs/sop/` (Simulasi & 7 SOP), `docs/audit/` (Laporan Audit), & `docs/keterlacakan.md`
