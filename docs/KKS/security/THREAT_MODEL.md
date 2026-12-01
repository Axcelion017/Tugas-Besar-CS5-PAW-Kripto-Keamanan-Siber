# Ringkasan Eksekutif Model Ancaman & Analisis Risiko — JagaMedis (`v0.3.5`)

Dokumen ini menyajikan ringkasan eksekutif pemodelan ancaman STRIDE dan 5 Risiko Prioritas Utama pada **JagaMedis** (sebelumnya Resilio-Health). Untuk analisis lengkap sesuai rubrik **Tugas 1 KKS (`sec-0.1`)**, rujuk langsung empat dokumen inti di direktori ini:
- [asset-inventory.md](./asset-inventory.md) — Inventaris 14 aset sistem (`AST-01`..`AST-14`) & penanda kriptografi
- [dfd.md](./dfd.md) — DFD Level 1 ber-ID dengan 4 *Trust Boundaries* (`TB-1`..`TB-4`) & 18 aliran data (`DF-01`..`DF-18`)
- [threat-model.md](./threat-model.md) — 16 ancaman STRIDE spesifik (`THR-01`..`THR-16`) beserta skor $L \times I$ per ancaman
- [risk-register.md](./risk-register.md) — 5 Risiko Prioritas Terpilih, mekanisme penurunan $L$/$I$, & pemetaan kontrol ke Tugas 2 & Tugas 3

---

## 1. Kasus Acuan Nyata Dunia Kesehatan
- **Insiden Global**: *Change Healthcare Ransomware* (Februari 2024, AS) melumpuhkan pemrosesan layanan ribuan faskes dan mengekspos data ~190 juta individu.
- **Insiden Nasional**: *PDNS 2 Brain Cipher Ransomware* (Juni 2024, Indonesia) menunjukkan risiko kelumpuhan layanan publik akibat ketergantungan penuh pada server pusat tanpa ketahanan *offline*, sementara laporan BSSN mencatat dominasi celah otorisasi aplikasi web (BOLA/IDOR) pada sektor kesehatan.

---

## 2. Lima (5) Risiko Prioritas Terpilih & Kontrol Mitigasi

| Peringkat | ID Risiko | Ancaman STRIDE | Skor Inheren $\rightarrow$ Residual | Kontrol Utama & Pemetaan Tugas KKS |
| :-: | :--- | :--- | :-: | :--- |
| **1** | **RSK-03** — BOLA / IDOR pada Server Actions & REST API `/api/v1/*` | `THR-06`, `THR-14` (*Elevation of Privilege*) | **`25` $\rightarrow$ `4`** | `requireSession()` / `requireApiSession()`, verifikasi atomik `access_grants` & PIN 6-digit DPJP, `403` anti-bocor PII, & log `IDOR_BLOCKED` (**Tugas 2 & Tugas 3**). |
| **2** | **RSK-01** — Pengungkapan Plaintext RME, Citra Medis, & Kunci Dekripsi | `THR-04`, `THR-09` (*Information Disclosure*) | **`20` $\rightarrow$ `4`** | *Zero-Knowledge Client-Side AEAD* `AES-256-GCM` + `AAD` + `HKDF-SHA256`, filter anti-BOPLA, & isolasi port PostgreSQL `expose: 5432` (**Tugas 2 & Tugas 3**). |
| **3** | **RSK-02** — Manipulasi Bit Ciphertext RME / Antrean Offline IndexedDB | `THR-02` (*Tampering*) | **`20` $\rightarrow$ `3`** | Verifikasi *constant-time* `HMAC-SHA256` (`crypto.subtle.verify`) *Fail-Closed* di klien & `POST /api/sync/outbox`, validasi `Zod v4`, & alarm `HMAC_MISMATCH` (**Tugas 2 & Tugas 3**). |
| **4** | **RSK-11** — Pembajakan Sesi, *Brute-Force* Kredensial, & Kerentanan Container | `THR-16` (*Spoofing*) | **`16` $\rightarrow$ `2`** | `Bcrypt` (`$2b$10$`), sesi persisten PostgreSQL `sessions` + cookie `HttpOnly` + `proxy.ts`, *Rate Limit* `HTTP 429` + Anti-Enumerasi `CWE-204`, OWASP Headers, serta hardening OS/Docker (Lynis 74, `USER node`, `cap_drop: ALL`, Trivy 0 Critical, SBOM) (**Tugas 2 & Tugas 3**). |
| **5** | **RSK-04** — Kelumpuhan Layanan Faskes akibat *Downtime* & *Ransomware* Lateral | `THR-05` (*Denial of Service*) | **`15` $\rightarrow$ `6`** | Arsitektur *Offline-First PWA* (`sw.js` + IndexedDB terenkripsi), *Faskes Ransomware Kill-Switch* (`HTTP 423 Locked`), & `HEALTHCHECK` `/api/health` (**Tugas 2, Tugas 3, & Final Project**). |

---

## 3. Ringkasan Risiko Sekunder Terkelola (`RSK-05` s.d. `RSK-12`)
- **RSK-05 (`THR-01`, `THR-08`)**: Verifikasi atomik e-KYC (NIK/KTP) & e-KYD (STR/SIP) dengan penguncian status `PENDING` hingga disetujui Admin Kemenkes.
- **RSK-06 (`THR-11`)**: *Client-Side Canvas Auto-Watermarking* permanen pada foto KTP & swafoto sebelum unggah.
- **RSK-07 (`THR-12`)**: Protokol *Break-Glass* IGD wajib indikasi klinis, izin terbatas 12 jam, dan alarm `CRITICAL` instan pada SIEM.
- **RSK-08 (`THR-03`, `THR-10`, `THR-13`)**: *Immutable Addendum* (Permenkes 24/2022 Pasal 21), `onDelete: Restrict`, atribusi STR/SIP, dan log audit *append-only*.
- **RSK-10 (`THR-15`)**: Validasi skema `Zod v4` berlapis di sisi server pada seluruh Server Actions dan `/api/v1/*` (RFC 9457).
- **RSK-12 (`THR-07`)**: CSPRNG IV 96-bit unik per enkripsi & pengikatan konteks `AAD` `PATIENT:id|RECORD:id|V:v` anti-*IV reuse* dan anti-*record swapping*.
