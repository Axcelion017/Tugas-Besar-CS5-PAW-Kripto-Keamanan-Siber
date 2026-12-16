# Tugas 3 — Integrasi Kriptografi Kunci Publik dan Manajemen Kunci

| Informasi | Detail |
| :--- | :--- |
| **Mata Kuliah** | Kriptografi (`Kriptografi-CS5-2026` / Kode `052357`) |
| **Sub-CPMK** | Sub-CPMK 4 (Bagian A) dan Sub-CPMK 5 (Bagian B) |
| **Bobot Penilaian** | 20% nilai akhir |
| **Pengumpulan** | Pekan 13, sebelum tenggat pada aktivitas ini; tag `v0.3` |
| **Pengerjaan** | Individual, pada produk digital bersama (satu *repository* dengan Pengembangan Aplikasi Web dan Keamanan Komputasi dan Siber) |
| **Dibuka (Opened)** | Thursday, 3 December 2026, 12:00 AM |
| **Tenggat (Due)** | Tuesday, 22 December 2026, 11:59 PM |
| **Demonstrasi** | Individual ±3 menit pada pertemuan pekan 13 |

> **Tujuan:** Mengintegrasikan mekanisme kunci publik ke alur utama produk (**Bagian A**) dan mengembangkan satu fitur kriptografi beserta pengelolaan kuncinya (**Bagian B**) dalam satu pengumpulan. *Checkpoint* pekan 9–12 bersifat formatif tanpa bobot.

---

## Ketentuan Minimum

### Bagian A (50 Poin — Sub-CPMK 4)
- [ ] Satu mekanisme kunci publik yang sesuai kebutuhan (**tanda tangan digital**, **pertukaran kunci dengan HKDF**, atau **enkripsi hibrida**) pada satu alur utama aplikasi.
- [ ] Tabel peran kunci dan alur data.
- [ ] Minimal **5 skenario uji**, minimal **4 berhasil**, termasuk minimal **1 uji negatif** *(untuk 100% pada A3: minimal 5 skenario berhasil, termasuk minimal 2 uji negatif, seluruhnya dapat dijalankan ulang)*.

### Bagian B (50 Poin — Sub-CPMK 5)
- [ ] Satu fitur kriptografi yang menjawab kebutuhan pengguna produk, termasuk pengelolaan kunci (**pembangkitan**, **penyimpanan**, **rotasi atau pencabutan**).
- [ ] `KEPUTUSAN.md` membandingkan minimal **2 alternatif** dengan kriteria yang jelas.
- [ ] Minimal **2 uji fitur**, termasuk minimal **1 uji negatif**.
- [ ] **Tidak menciptakan algoritma baru.**

### Kebijakan Repository & AI
- [ ] `AI_LOG.md` bila memakai AI (alat, tujuan, ringkasan perintah, bagian yang dipakai atau diubah, dan cara memeriksanya).
- [ ] **Tidak ada kunci privat, token, password, secrets, atau data pribadi di repository**; pakai data sintetis.
- [ ] Mahasiswa wajib mampu menjelaskan seluruh kode yang dikumpulkan.

---

## Pengumpulan & Demonstrasi

- **Teks Daring:** Tulis tautan *repository*, tag `v0.3`, dan penunjuk berkas Bagian A dan B pada kolom teks daring sebelum tenggat.
- **Perhitungan Skor:** `Skor Tugas 3 = Bagian A (0–50) + Bagian B (0–50)`
- **Demonstrasi:** Individual ±3 menit pada pertemuan pekan 13.

---

## Daftar Checkpoint 1–4 Menuju Tugas 3

> **Catatan:** Seluruh *checkpoint* pekan 9–12 bersifat **formatif (tanpa bobot; tidak masuk nilai akhir)** untuk membantu persiapan bertahap menuju pengumpulan tunggal Tugas 3 pada pekan 13.

### Checkpoint 1 Tugas 3 — Latihan Pekan 9: Integrasi Kunci Publik
- **Jadwal:** Opened: Saturday, 14 November 2026, 12:00 AM · Due: Friday, 20 November 2026, 11:59 PM
- **Jenis:** Formatif (tanpa bobot; tidak masuk nilai akhir)
- **Pekan:** 9 · **Mendukung:** Tugas 3 Bagian A (*checkpoint 1*)
- **Pengerjaan:** Individual, pada *repository* produk sendiri.
- **Instruksi:** Jalankan satu alur tanda tangan digital atau pertukaran kunci dengan pustaka sesuai kebutuhan produk, lalu jelaskan peran setiap kunci.
- **Luaran:**
  - [ ] Tautan *repository* pada cabang latihan.
  - [ ] Tabel peran kunci produk: kunci publik, kunci privat, pemilik, tempat simpan.
- **Umpan Balik:** Dinilai pada skala 0–100 untuk umpan balik; nilai ini tidak masuk nilai akhir. Kriteria: ketepatan konsep, fungsi berjalan, dan kejelasan penjelasan.
- **Sumber Pendukung:**
  - Ruang Belajar Pekan 9 — Public-Key Cryptography dan Digital Signature
  - Slide Pekan 9 — Kunci Publik dan Tanda Tangan Digital
  - Contoh Repository MeterLog — Latihan Pekan 9 (Checkpoint 1)
  - NIST FIPS 186-5 — Digital Signature Standard (DSS)
  - RFC 8032 — Edwards-Curve Digital Signature Algorithm (EdDSA)
  - pyca/cryptography — Ed25519 signing
  - Panduan Repository dan Milestone
  - Kebijakan Penggunaan AI

---

### Checkpoint 2 Tugas 3 — Integrasi Alur Utama
- **Jadwal:** Opened: Saturday, 21 November 2026, 12:00 AM · Due: Friday, 27 November 2026, 11:59 PM
- **Jenis:** Formatif (tanpa bobot; tidak masuk nilai akhir)
- **Pekan:** 10 · **Mendukung:** Tugas 3 Bagian A (*checkpoint 2*)
- **Pengerjaan:** Individual, pada *repository* produk sendiri.
- **Instruksi:** Integrasikan mekanisme kunci publik ke satu alur utama aplikasi, dari masukan sampai keluaran yang dapat diperiksa. Siapkan minimal 5 skenario uji; targetkan minimal 4 berhasil.
- **Luaran:**
  - [ ] Tautan *repository* dan *commit* yang diperiksa.
  - [ ] Alur data dan tabel peran kunci.
  - [ ] Hasil sementara skenario uji.
  - *Catatan:* Tag `v0.3` dibuat saat Tugas 3 dikumpulkan pada pekan 13, bukan pada *checkpoint* ini.
- **Umpan Balik:** Dinilai pada skala 0–100 untuk umpan balik; nilai ini tidak masuk nilai akhir. Kriteria: ketepatan konsep, fungsi berjalan, dan kejelasan penjelasan.

---

### Checkpoint 3 Tugas 3 — Eksperimen Pekan 11: Pengelolaan Kunci
- **Jadwal:** Opened: Saturday, 28 November 2026, 12:00 AM · Due: Friday, 4 December 2026, 11:59 PM
- **Jenis:** Formatif (tanpa bobot; tidak masuk nilai akhir)
- **Pekan:** 11 · **Mendukung:** Tugas 3 Bagian B (*checkpoint 3*)
- **Pengerjaan:** Individual, pada *repository* produk sendiri.
- **Instruksi:** Rancang siklus hidup kunci untuk fitur produk (pembangkitan, penyimpanan, rotasi atau pencabutan, pemusnahan) dan bandingkan minimal dua alternatif dengan kriteria yang jelas.
- **Luaran:**
  - [ ] Tautan *repository* pada cabang eksperimen.
  - [ ] Draf `KEPUTUSAN.md`: kebutuhan, alternatif, kriteria, dan keputusan.
- **Umpan Balik:** Dinilai pada skala 0–100 untuk umpan balik; nilai ini tidak masuk nilai akhir. Kriteria: ketepatan konsep, fungsi berjalan, dan kejelasan penjelasan.
- **Sumber Pendukung:**
  - Ruang Belajar Pekan 11 — Key Management dan PKI
  - Slide Pekan 11 — Manajemen Kunci dan PKI
  - Contoh Repository MeterLog — Eksperimen Pekan 11 (Checkpoint 3)
  - Skrip Percobaan Pekan 11 — Manajemen Kunci
  - NIST SP 800-57 Part 1 Rev. 5 — Recommendation for Key Management: Part 1 – General
  - OWASP Key Management Cheat Sheet
  - Panduan Repository dan Milestone
  - Kebijakan Penggunaan AI

---

### Checkpoint 4 Tugas 3 — Kuis Pekan 12: Desain Berbasis Kasus
- **Jadwal:** Opened: Wednesday, 9 December 2026, 4:07 PM · Closed: Wednesday, 9 December 2026, 4:28 PM
- **Jenis:** Formatif (tanpa bobot; tidak masuk nilai akhir); *checkpoint 4* Tugas 3
- **Pekan:** 12 · **Pelaksanaan:** Rabu, 9 Desember 2026, 16.07–16.28 WIB di kelas; batas waktu 15 menit; satu percobaan
- **Bentuk:** 10 soal pilihan ganda dalam dua kasus
- **Cakupan:** Sertifikat X.509, rantai kepercayaan, autentikasi kunci, konsep TLS, dan pemilihan rancangan fitur beserta alasannya untuk kasus penerapan (persiapan Bagian B Tugas 3).
- **Petunjuk:**
  - Kerjakan di kelas secara individual tanpa AI generatif; laptop hanya untuk LMS.
  - Baca setiap soal dengan cermat; satu soal per halaman, navigasi bebas.
  - Percobaan terkirim otomatis saat batas waktu habis.
  - Jawaban benar dan umpan balik dibuka setelah kuis ditutup, lalu dibahas.
  - Catatan pribadi boleh dibuka.
- **Sumber Pendukung:**
  - Ruang Belajar Pekan 12 — Certificate, Trust, PKI, dan TLS
  - Slide Pekan 12 — Sertifikat, Autentikasi Kunci, dan TLS
  - Skrip Percobaan Pekan 12 — Sertifikat dan TLS Lokal
  - Kebijakan Penggunaan AI

---

## Ringkasan Penilaian (Rubrik R3 — 100 Poin)

> **Ketentuan Rubrik:** Rubrik RPS Kriptografi 052357 Revisi Final (Lampiran 2). Setiap kriteria memakai lima tingkat: **0%**, **40%**, **60%**, **80%**, dan **100%** dari poin kriteria. Total **100 poin** menjadi nilai komponen (**0–100**).
>
> Satu pengumpulan pada pekan 13 (tag `v0.3`). **Bagian A (A1–A3) = 50 poin** untuk Sub-CPMK 4; **Bagian B (B1–B4) = 50 poin** untuk Sub-CPMK 5. **Skor Tugas 3 = Bagian A + Bagian B.** Catat skor Bagian A dan B untuk laporan capaian CPMK.

### Ringkasan Bagian A — Sub-CPMK 4 (50 Poin)

| Kode | Kriteria | Poin | Level | Bukti Utama |
| :---: | :--- | :---: | :---: | :--- |
| **A1** | Integrasi mekanisme kunci publik ke alur utama | 20 | C3 | Kode alur utama; demonstrasi |
| **A2** | Peran kunci dan alur data | 10 | C3 | Tabel peran kunci; diagram alur data |
| **A3** | Skenario uji alur utama | 20 | C3 | Tabel skenario; keluaran pengujian otomatis |
| | **Total Bagian A** | **50** | | |

### Ringkasan Bagian B — Sub-CPMK 5 (50 Poin)

| Kode | Kriteria | Poin | Level | Bukti Utama |
| :---: | :--- | :---: | :---: | :--- |
| **B1** | Rancangan fitur kriptografi berbasis kebutuhan pengguna | 15 | C6 | Dokumen rancangan fitur: masalah, pengguna, ancaman, cara kerja |
| **B2** | Keputusan desain dan alternatif | 10 | C6 | Catatan keputusan (`KEPUTUSAN.md`) |
| **B3** | Implementasi fitur dan pengelolaan kunci | 15 | C3 | Kode fitur; dokumentasi siklus hidup kunci |
| **B4** | Uji fitur | 10 | C3 | Uji fitur dan keluarannya |
| | **Total Bagian B** | **50** | | |

---

## Detail Rubrik Penilaian (RPS Kriptografi 052357 Revisi Final — Lampiran 2)

### Bagian A — Sub-CPMK 4 (50 Poin)

#### A1 · Integrasi mekanisme kunci publik ke alur utama (20 poin; Sub-CPMK 4, C3)
**Bukti:** Kode alur utama; demonstrasi

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada mekanisme kunci publik yang berjalan. |
| 40% | 8 | Mekanisme kunci publik berjalan sebagai skrip terpisah dan tidak dipanggil dari alur aplikasi. |
| 60% | 12 | Mekanisme dipanggil dari alur aplikasi untuk sebagian kasus; ada kesalahan penerapan non-kritis. |
| 80% | 16 | Mekanisme yang sesuai kebutuhan (tanda tangan, pertukaran kunci, atau hibrida) berjalan pada satu alur utama lengkap dari masukan sampai keluaran yang dapat diperiksa. |
| 100% | 20 | Seperti 80%, dengan algoritma dan parameter sesuai dokumentasi resmi; kegagalan verifikasi atau pertukaran kunci ditangani gagal tertutup. |

#### A2 · Peran kunci dan alur data (10 poin; Sub-CPMK 4, C3)
**Bukti:** Tabel peran kunci; diagram alur data

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada. |
| 40% | 4 | Daftar kunci tanpa pemegang dan tujuan. |
| 60% | 6 | Tabel kunci lengkap, tetapi alur data atau distribusi kunci publik tidak jelas. |
| 80% | 8 | Tabel kunci dan alur data jelas: pembuat, pemegang, tujuan, dan tempat penyimpanan setiap kunci. |
| 100% | 10 | Seperti 80%, ditambah cara memastikan keaslian kunci publik (sidik jari, registri, atau sertifikat). |

#### A3 · Skenario uji alur utama (20 poin; Sub-CPMK 4, C3)
**Bukti:** Tabel skenario; keluaran pengujian otomatis

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada uji. |
| 40% | 8 | Kurang dari 5 skenario, atau kurang dari 4 berhasil. |
| 60% | 12 | 5 skenario dengan 4 berhasil; tidak ada uji negatif. |
| 80% | 16 | Minimal 5 skenario dengan minimal 4 berhasil, termasuk minimal 1 uji negatif (misalnya tanda tangan tidak sah atau kunci publik lain ditolak). |
| 100% | 20 | Minimal 5 skenario berhasil, termasuk minimal 2 uji negatif; seluruhnya dapat dijalankan ulang. |

---

### Bagian B — Sub-CPMK 5 (50 Poin)

#### B1 · Rancangan fitur kriptografi berbasis kebutuhan pengguna (15 poin; Sub-CPMK 5, C6)
**Bukti:** Dokumen rancangan fitur: masalah, pengguna, ancaman, cara kerja

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada rancangan fitur. |
| 40% | 6 | Fitur meniru contoh perkuliahan tanpa penyesuaian dengan kebutuhan produk. |
| 60% | 9 | Fitur terkait kebutuhan, tetapi pengguna yang dilayani atau ancaman yang dihadapi tidak dirumuskan. |
| 80% | 12 | Rancangan merumuskan masalah, pengguna, ancaman, dan cara kerja fitur yang disesuaikan dengan produk. |
| 100% | 15 | Seperti 80%, dan rancangan memadukan mekanisme secara tepat (misalnya tanda tangan dan pengelolaan kunci) dengan asumsi dan batas keamanan yang eksplisit. |

#### B2 · Keputusan desain dan alternatif (10 poin; Sub-CPMK 5, C6)
**Bukti:** Catatan keputusan (`KEPUTUSAN.md`)

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada catatan keputusan. |
| 40% | 4 | Keputusan ditulis tanpa alternatif. |
| 60% | 6 | Satu alternatif disebut tanpa kriteria pembanding. |
| 80% | 8 | Minimal 2 alternatif dibandingkan dengan kriteria yang jelas; pilihan beralasan. |
| 100% | 10 | Seperti 80%, ditambah konsekuensi, pemicu peninjauan ulang, dan bukti uji atau ukuran yang mendukung keputusan. |

#### B3 · Implementasi fitur dan pengelolaan kunci (15 poin; Sub-CPMK 5, C3)
**Bukti:** Kode fitur; dokumentasi siklus hidup kunci

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Fitur tidak berjalan. |
| 40% | 6 | Fitur berjalan sebagian; kunci dikelola manual tanpa dokumentasi. |
| 60% | 9 | Fitur berjalan; pengelolaan kunci hanya mencakup pembangkitan dan penyimpanan. |
| 80% | 12 | Fitur terintegrasi; pengelolaan kunci mencakup pembangkitan, penyimpanan, dan rotasi atau pencabutan sesuai rancangan. |
| 100% | 15 | Seperti 80%, ditambah penanganan kompromi kunci yang diterapkan dan diuji. |

#### B4 · Uji fitur (10 poin; Sub-CPMK 5, C3)
**Bukti:** Uji fitur dan keluarannya

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak ada uji fitur. |
| 40% | 4 | Uji hanya mencakup kasus normal. |
| 60% | 6 | Ada minimal 1 uji negatif fitur, tetapi hasil yang diharapkan tidak spesifik. |
| 80% | 8 | Minimal 2 uji fitur, termasuk minimal 1 uji negatif dengan hasil yang diharapkan spesifik. |
| 100% | 10 | Seperti 80%, dan uji membuktikan manfaat fitur bagi pengguna (sebelum dan sesudah fitur) serta dapat dijalankan ulang. |

---

## Sumber Pendukung Tugas 3

- Ruang Belajar Pekan 9 — Public-Key Cryptography dan Digital Signature
- Ruang Belajar Pekan 10 — Hybrid Cryptography
- Ruang Belajar Pekan 11 — Key Management dan PKI
- Ruang Belajar Pekan 12 — Certificate, Trust, PKI, dan TLS
- Ruang Belajar Pekan 13 — Integrasi Public-Key Cryptography dan Key Management
- Slide Pekan 13 — Pengembangan Fitur dan Tugas 3
- Contoh Repository MeterLog v0.4 — Fitur Bagian B dan `KEPUTUSAN.md`
- NIST SP 800-57 Part 1 Rev. 5 — Recommendation for Key Management: Part 1 – General
- RFC 5280 — Internet X.509 PKI Certificate and CRL Profile
- NIST FIPS 186-5 — Digital Signature Standard (DSS)
- RFC 7748 — Elliptic Curves for Security (X25519/X448)
- Panduan Repository dan Milestone
- Kebijakan Penggunaan AI
