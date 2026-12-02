# Ringkasan Eksekutif Model Ancaman & Analisis Risiko — JagaMedis (`v0.3.5`)

Dokumen ini menyajikan ringkasan eksekutif pemodelan ancaman STRIDE dan 5 Risiko Prioritas Utama (`RSK-01` s.d. `RSK-05`) pada **JagaMedis** (sebelumnya Resilio-Health). Untuk analisis lengkap sesuai rubrik **Tugas 1 KKS (`sec-0.1`)**, rujuk langsung empat dokumen inti di direktori ini:
- [asset-inventory.md](./asset-inventory.md) — Inventaris 14 aset sistem (`AST-01`..`AST-14`) & penanda 8 aset terproteksi kriptografi
- [dfd.md](./dfd.md) — DFD Level 1 ber-ID dengan 4 *Trust Boundaries* (`TB-1`..`TB-4`) & 18 aliran data (`DF-01`..`DF-18`)
- [threat-model.md](./threat-model.md) — 16 ancaman STRIDE spesifik (`THR-01`..`THR-16`) beserta skor $L \times I$ per ancaman
- [risk-register.md](./risk-register.md) — 5 Risiko Prioritas Terpilih (`RSK-01`..`RSK-05`), mekanisme penurunan $L$/$I$, & pemetaan kontrol ke Tugas 2 & Tugas 3

---

## 1. Kasus Acuan Nyata Dunia Kesehatan
- **Insiden Global**: *Change Healthcare Ransomware* (Februari 2024, AS) melumpuhkan pemrosesan layanan ribuan faskes dan mengekspos data ~190 juta individu.
- **Insiden Nasional**: *PDNS 2 Brain Cipher Ransomware* (Juni 2024, Indonesia) menunjukkan risiko kelumpuhan layanan publik akibat ketergantungan penuh pada server pusat tanpa ketahanan *offline*, sementara laporan BSSN mencatat dominasi celah otorisasi aplikasi web (BOLA/IDOR) pada sektor kesehatan.

---

## 2. Lima (5) Risiko Prioritas Terpilih (`RSK-01` s.d. `RSK-05`)

| Peringkat | ID Risiko | Ancaman STRIDE | Skor Inheren $\rightarrow$ Residual | Kontrol Utama & Pemetaan Tugas KKS |
| :-: | :--- | :--- | :-: | :--- |
| **1** | **RSK-01** — BOLA / IDOR & BFLA pada Server Actions & 21 Route Handlers API | `THR-06`, `THR-14` (*Elevation of Privilege*) | **`25` $\rightarrow$ `4`** | `proxy.ts`, `requireSession()` / `requireApiSession()`, verifikasi atomik `access_grants` & PIN 6-digit DPJP, *Zero-Knowledge Admin*, `403` RFC 9457, 20 uji akses seimbang, & log `IDOR_BLOCKED` (**Tugas 2 & Tugas 3**). |
| **2** | **RSK-02** — Pengungkapan Plaintext RME, Citra Medis (`medical_images`), & Kunci Dekripsi | `THR-04`, `THR-09` (*Information Disclosure*) | **`20` $\rightarrow$ `4`** | *Zero-Knowledge Client-Side AEAD* `AES-256-GCM` + `AAD` + `HKDF-SHA256`, filter anti-BOPLA, & isolasi port PostgreSQL `expose: 5432` tanpa publikasi port (**Tugas 2 & Tugas 3**). |
| **3** | **RSK-03** — Manipulasi Bit Ciphertext IndexedDB Offline & Bypass Validasi Input | `THR-02`, `THR-15` (*Tampering*) | **`20` $\rightarrow$ `3`** | Verifikasi *constant-time* `HMAC-SHA256` (`crypto.subtle.verify`) *Fail-Closed* di klien & `POST /api/sync/outbox`, validasi `Zod v4` server-side, & alarm `HMAC_MISMATCH` (**Tugas 2 & Tugas 3**). |
| **4** | **RSK-04** — Kompromi Kredensial, Pembajakan Sesi, & Eskalasi Host VM / Container | `THR-16` (*Spoofing / EoP*) | **`16` $\rightarrow$ `2`** | `Bcrypt` (`$2b$10$`), sesi PostgreSQL `sessions` (`HttpOnly`), hardening VM Multipass (SSH key-only, `PermitRootLogin no`, UFW, Lynis $\ge 70$), hardening container (`USER node`, `cap_drop: ALL`, port `app`/`db` tidak dipublikasikan, Trivy 0 Critical, SBOM), *Rate Limit* `429`, Anti-Enumerasi `CWE-204`, & 6 OWASP Headers (**Tugas 2 & Tugas 3**). |
| **5** | **RSK-05** — Kelumpuhan Layanan Faskes akibat *Downtime*, *Ransomware* Lateral, & Banjir Log | `THR-05` (*Denial of Service*) | **`15` $\rightarrow$ `6`** | Arsitektur *Offline-First PWA* (`sw.js` + IndexedDB terenkripsi), *Faskes Ransomware Kill-Switch* (`QUARANTINED`), isolasi jaringan internal + `HEALTHCHECK` `/api/health`, serta paginasi server SIEM (10/hal) & Audit Inbox (5/batch) (**Tugas 2, Tugas 3, & Final Project**). |

---

## 3. Ringkasan Risiko Sekunder Terkelola (`RSK-06` s.d. `RSK-10`)
- **RSK-06 (`THR-01`, `THR-08`)**: Verifikasi atomik e-KYC (NIK/KTP) & e-KYD (STR/SIP) dengan penguncian status `PENDING` & `doctors.is_active = false` hingga disetujui Admin Kemenkes.
- **RSK-07 (`THR-11`)**: *Client-Side Canvas Auto-Watermarking* permanen pada foto KTP & swafoto sebelum unggah.
- **RSK-08 (`THR-12`)**: Protokol *Break-Glass* IGD wajib indikasi klinis, izin terbatas 12 jam, dan alarm `CRITICAL` instan pada SIEM.
- **RSK-09 (`THR-03`, `THR-10`, `THR-13`)**: *Immutable Addendum* (Permenkes 24/2022 Pasal 21), `onDelete: Restrict`, atribusi STR/SIP, dan log audit *append-only*.
- **RSK-10 (`THR-07`)**: CSPRNG IV 96-bit unik per enkripsi & pengikatan konteks `AAD` `PATIENT:id|RECORD:id|V:v` anti-*IV reuse* dan anti-*record swapping*.
