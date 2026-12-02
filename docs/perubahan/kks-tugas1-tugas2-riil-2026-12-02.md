# Log Perubahan: Penyelarasan Penuh Tugas 1 (`sec-0.1`), Hardening Riil VM & Container Tugas 2 (`sec-0.2`), & Pemutakhiran 36 Standar Acuan (`v0.3.5`)

> **Metadata Perubahan**
> - **Branch Git**: `Fiksasi-Tugas-1`
> - **Tanggal & Waktu (WIB)**: 1–2 Desember 2026 (20:09 WIB – 07:35 WIB)
> - **Versi Basis Kode**: **`v0.3.5`** (`Next.js ^16.4.5`, `PostgreSQL 17.6`, `Prisma 7.10.1`)
> - **Rujukan Dokumen Utama**: [docs/KKS/README.md](../KKS/README.md) | [docs/standar/matriks_standar_acuan_v0.3.md](../standar/matriks_standar_acuan_v0.3.md)

---

## 1. Ringkasan Perbandingan Sebelum vs Sesudah

| Area Evaluasi | Kondisi Sebelumnya | Kondisi Setelah Perbaikan (`2 Des 2026`) | Dampak Utama |
| :--- | :--- | :--- | :--- |
| **Struktur Direktori KKS** | Berkas tersebar di `docs/security/*`, `docs/keamanan.md`, dan `docs/THREAT_MODEL.md`. | Terpusat rapi per mata kuliah di `docs/KKS/Security/`, `docs/KKS/Tugas2/`, `docs/KKS/README.md`, & `docs/KKS/PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md` (`docs/security/` dihapus). | Pembagian dokumentasi per mata kuliah sejajar dengan `docs/PAW/` & `docs/cryptography/`. |
| **Tugas 1 KKS (`sec-0.1`)** | DFD mencampur proses server di zona klien, tanpa ID aliran `DF-*`, tanpa skor $L \times I$ di `threat-model.md`, dan `risk-register.md` kehilangan pemetaan Tugas 2/3. | 14 aset sesuai 17 tabel `prisma/schema.prisma`, 4 *Trust Boundaries* (`TB-1`..`TB-4`), 18 aliran `DF-01`..`DF-18`, 16 ancaman STRIDE ber-skor $L \times I$, dan 5 Risiko Prioritas bersih **`RSK-01` s.d. `RSK-05`** (+ `RSK-06`..`RSK-10`). | 100% patuh Rubrik 100 Poin Tugas 1 & sinkron penuh dengan arsitektur `v0.3.5`. |
| **Uji Akses RBAC & Bcrypt (`security/access-tests.md`)** | `tests/access-control.test.ts` hanya menguji array lokal buatan sendiri (8 tes); hash Bcrypt contoh berupa string fiktif. | **20/20 tes integrasi nyata seimbang (`10 Positif vs 10 Negatif`)** memanggil `proxy.ts`, `requireSession()`, `requireApiSession()`, & 9 Route Handlers API; bukti hash `Bcrypt` `$2b$10$` (60 karakter) asli dari PostgreSQL 17. | Nol halusinasi; membuktikan penolakan BOLA/BFLA & `bcrypt.compare` riil. |
| **VM Linux & Audit Lynis (`security/lynis-*.txt`)** | Log Lynis 32–52 baris buatan tangan + skrip tiruan container `setup-docker-node.sh` dengan `skip-test`. | VM Ubuntu 22.04 LTS nyata **`jagamedis-vm`** via **Lima (`vz` Apple Virtualization)** (`Linux 5.15.0-198-generic`, `systemd`), `sshd -T` (`permitrootlogin no`, `passwordauthentication no`), UFW aktif, dan log **Lynis 3.0.7 asli (`58 -> 75`)** tanpa `skip-test`. | 100% autentik di atas VM Linux nyata; skrip tiruan `setup-docker-node.sh` dihapus. |
| **Hardening Container (`Dockerfile` & `docker-compose.yml`)** | Port `app` (`3000:3000`) masih dipublikasikan ke host; CLI `npm`/`yarn` masih ada di citra runner; `db` berjalan default. | Ketiga container berjalan **non-root** (`gateway` UID 101, `app` UID 1000 `USER node`, `db` UID 70 `postgres`), `cap_drop: ALL`, `no-new-privileges:true`, **port `app` & `db` tidak dipublikasikan (`expose` saja)**, akses lokal terkontrol via `gateway` `127.0.0.1:8080`. | 100% patuh syarat *"port app dan db tidak dipublikasikan"* & CIS Docker Benchmark. |
| **Trivy Scan & SBOM (`security/image-scan-*.txt`, `sbom.cdx.json`)** | Log Trivy 25 baris buatan tangan (`node:20-alpine`); SBOM manual hanya 9 paket. | **Trivy v0.76.2 asli**: `jagamedis:v0.1-before` (Debian 11.8) **642 kerentanan (13 CRITICAL)** $\rightarrow$ `jagamedis:sec-0.2` (Alpine 3.24.4 + patch `next@^16.4.5` & overrides) **0 kerentanan total (`0 CRITICAL`)**; SBOM asli **CycloneDX 1.7 (237 komponen)**. | Pengurangan 100% CVE & SBOM rantai pasok autentik. |
| **Panduan Lintas OS & Katalog Standar** | Hanya fokus macOS/bash; katalog pusat memuat 30 standar (`v0.3.4`). | Panduan terpisah **macOS & Windows** (`PANDUAN_UJI_DAN_DEMO.md`), panduan VM vs Docker + VMware + Staging/Rilis (`PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md`), `.gitattributes` anti-CRLF, `verify-hardening.sh` deteksi multi-OS, dan **36 Standar Acuan** di `matriks_standar_acuan_v0.3.md`. | Siap diuji siapa pun di macOS maupun Windows. |

---

## 2. Daftar Rinci Perubahan Berkas

### A. Berkas Baru
- `.gitattributes` — Mengunci `*.sh text eol=lf` agar bebas error `CRLF` di Windows.
- `docker/Dockerfile.before` — Citra baseline sebelum perbaikan (`node:20.9.0-bullseye-slim`, root) untuk reproduksi pindai Trivy *before*.
- `docker/nginx-unprivileged.conf` — Konfigurasi reverse proxy non-root (`UID 101`) untuk container `gateway`.
- `scripts/setup-vm.sh` — Otomatisasi setup VM Ubuntu 22.04 LTS nyata via Lima (`jagamedis-vm`) + eksekusi Lynis *before/after*.
- `docs/KKS/README.md` — Indeks dokumentasi mata kuliah KKS lintas Tugas 1, Tugas 2, dan Tugas 3.
- `docs/KKS/PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md` — Referensi mandiri perbedaan VM vs Docker, simulasi VMware Fusion/Workstation, dan alur deployment *Staging/Production* hingga HTTPS aktif.
- `docs/KKS/Tugas2/LaporanTugas2_KKS.md` & `docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md` — Laporan lengkap berbasis bukti riil dan panduan uji/demo lintas macOS & Windows.
- `docs/perubahan/kks-tugas1-tugas2-riil-2026-12-02.md` — Dokumen log perubahan ini.

### B. Berkas Dipindahkan & Diperbarui
- `docs/security/{asset-inventory,dfd,threat-model,risk-register}.md`, `docs/security/{DFDImage,dataflowmatrix}.png`, `docs/keamanan.md`, `docs/THREAT_MODEL.md` $\rightarrow$ **`docs/KKS/Security/*`** (diperbarui penuh ke `v0.3.5` & penomoran `RSK-01`..`RSK-05`).
- `tests/access-control.test.ts` — Dirombak dari 8 tes array lokal menjadi 20 tes integrasi nyata (`10 Positif vs 10 Negatif`).
- `Dockerfile`, `docker-compose.yml`, `package.json`, `package-lock.json` — Pengerasan container non-root, penghapusan publikasi port `app`/`db`, dan patching `next@^16.4.5` + overrides (`cross-spawn@^7.1.0`, `effect@^3.22.1`, `sharp@^0.35.5`).
- `scripts/harden-os.sh`, `scripts/setup-multipass-vm.sh`, `scripts/verify-hardening.sh` — Murni hardening OS tanpa `skip-test` dan verifikasi otomatis 5 pilar lintas OS.
- `security/{access-tests.md,lynis-before.txt,lynis-after.txt,image-scan-before.txt,image-scan-after.txt,sbom.cdx.json}` & salinan sinkron di `docs/Tugas2/KKS/security/` + `docs/Tugas2/KKS/LaporanTugas2_KKS.md`.
- `docs/standar/matriks_standar_acuan_v0.3.md`, `docs/perubahan/README.md`, `CHANGELOG.md`, `EVALUASI.md`, `README.md`, `AI_LOG.md`.

### C. Berkas Dihapus
- `docs/security/` (direktori lama setelah dipindahkan ke `docs/KKS/Security/`).
- `scripts/setup-docker-node.sh` (skrip tiruan container Ubuntu yang sebelumnya keliru mensimulasikan VM dengan `skip-test` Lynis).

---

## 3. Bukti Verifikasi Terakhir

- `./scripts/verify-hardening.sh`: **5/5 pilar lulus** (20/20 Vitest RBAC, VM `jagamedis-vm` `permitrootlogin no` & `passwordauthentication no`, Lynis `58 -> 75`, non-root & tanpa publikasi port `app`/`db`, Trivy `0 CRITICAL`, SBOM `237` komponen).
- `npx vitest run` (suite penuh): **11/11 berkas, 90/90 skenario lulus (100%, `1.17s`)** — mencakup 20/20 RBAC/BOLA, 19/19 REST API v1 RFC 9457 (termasuk perbaikan mock `mockPrisma.faskes.count`), 15/15 Zod v4, 8/8 Kriptografi, 2/2 Transaksi `RESTRICT`, serta seluruh *Quality Gates* Fase 1–4, `v0.3.4`, & e-KYD `v0.3.5`.
- `POSTGRES_PASSWORD=demo_verify_only docker compose config --quiet`: **Valid (exit 0)**.
- `npm run lint`: **0 error, 0 warning**.
