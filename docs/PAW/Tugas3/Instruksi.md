# Tugas 3 — API Terintegrasi, Autentikasi, dan Pengujian Keamanan Aplikasi

**Milestone 3: Integrasi API, Autentikasi, Otorisasi, dan Keamanan Produk Web**

| Informasi | Detail |
| :--- | :--- |
| **Mata Kuliah** | Pengembangan Aplikasi Web (`Pengembangan Aplikasi Web-CS5-2026` / Kode `052355`) |
| **Sub-CPMK** | Sub-CPMK 4 (Bagian A) dan Sub-CPMK 5 (Bagian B) |
| **Bobot Penilaian** | 20% nilai akhir |
| **Bentuk Pengerjaan** | Individu |
| **Tag GitHub** | `v0.3` |
| **Penilaian** | Bagian A (50 poin) dan Bagian B (50 poin) — Total 100 poin |
| **Dibuka (Opened)** | Thursday, 3 December 2026, 5:00 AM |
| **Tenggat (Due)** | Sabtu, 19 Desember 2026, 23.59 WIB *(Saturday, 19 December 2026, 11:59 PM)* |
| **Metode Evaluasi** | Repository GitHub dan bukti pengujian *(tanpa demonstrasi atau presentasi individual)* |

---

## Deskripsi Tugas

Tugas 3 merupakan tahap ketiga pengembangan produk aplikasi web individu yang telah dikembangkan melalui Milestone 1 (`v0.1`) dan Milestone 2 (`v0.2`). Pada tahap ini, mahasiswa mengembangkan integrasi layanan melalui RESTful API, menerapkan autentikasi dan otorisasi, serta mengevaluasi keamanan aplikasi berdasarkan risiko yang relevan.

Mahasiswa wajib melanjutkan produk dan *repository* GitHub yang sama. Seluruh fitur API, integrasi layanan, mekanisme autentikasi, dan kontrol keamanan harus diterapkan pada fungsi utama produk yang sedang dikembangkan. Mahasiswa tidak diperkenankan membuat aplikasi terpisah hanya untuk memenuhi persyaratan tugas.

Pengembangan mengacu pada materi pembelajaran hingga Pekan 13. Tugas dibagi menjadi dua bagian yang saling terintegrasi, yaitu pengembangan API dan integrasi layanan (**Bagian A**), serta autentikasi, otorisasi, dan pengujian keamanan aplikasi (**Bagian B**).

Produk ini juga menjadi bagian dari pengembangan terintegrasi dengan mata kuliah **Praktikum Pengembangan Aplikasi Web**, **Keamanan Komputasi dan Siber**, serta **Kriptografi**. Penilaian pada mata kuliah Pengembangan Aplikasi Web tetap berfokus pada kompetensi dan rubrik yang telah ditetapkan.

---

## Bagian A — Pengembangan API dan Integrasi Layanan

Bagian A berfokus pada pengembangan antarmuka layanan yang memungkinkan produk mengakses, mengelola, dan mempertukarkan data secara terstruktur. API yang dibangun harus mendukung kebutuhan nyata produk yang telah dikembangkan.

1. **Melanjutkan produk Milestone 2.** Menggunakan produk `v0.2` sebagai dasar pengembangan tanpa menghilangkan fitur, struktur database, dan fungsi CRUD yang telah diimplementasikan.
2. **Merancang RESTful API.** Mengembangkan minimal lima *endpoint* REST yang relevan dengan kebutuhan produk. *Endpoint* menggunakan metode HTTP, *status code*, dan struktur *resource* yang sesuai.
3. **Mengimplementasikan API.** Menghubungkan *endpoint* dengan logika server dan database yang telah dikembangkan. Gunakan mekanisme penanganan permintaan dan respons yang konsisten.
4. **Menerapkan standar respons kesalahan.** Menangani kesalahan API secara konsisten menggunakan format *Problem Details* sesuai **RFC 9457**.
5. **Mengintegrasikan layanan eksternal.** Menggunakan minimal satu layanan eksternal gratis atau *sandbox* yang relevan dengan fungsi utama produk. Integrasi harus digunakan dalam alur aplikasi, bukan sekadar contoh pemanggilan API.
6. **Menangani kondisi layanan.** Menyediakan indikator *loading*, penanganan kegagalan permintaan, dan informasi status yang dapat dipahami pengguna.
7. **Menyusun dokumentasi OpenAPI.** Mendokumentasikan *endpoint*, parameter, *request*, *response*, *status code*, dan skema data pada berkas `docs/api/openapi.yaml`.
8. **Menerapkan pengujian otomatis.** Menggunakan **Vitest** untuk menguji minimal lima *endpoint*, termasuk skenario keberhasilan dan kesalahan.

---

## Bagian B — Autentikasi, Otorisasi, dan Keamanan Aplikasi

Bagian B berfokus pada penerapan mekanisme pengendalian akses dan evaluasi keamanan terhadap produk yang sama. Kontrol keamanan harus melindungi fungsi, data, dan layanan yang telah dikembangkan pada milestone sebelumnya.

1. **Mengimplementasikan autentikasi.** Menyediakan mekanisme autentikasi yang memungkinkan aplikasi mengenali identitas pengguna dan mengelola sesi secara aman.
2. **Menerapkan otorisasi berbasis peran.** Mengimplementasikan minimal dua peran pengguna dengan kewenangan berbeda sesuai kebutuhan produk.
3. **Melindungi akses aplikasi.** Menerapkan pemeriksaan autentikasi dan otorisasi pada rute, *endpoint* API, dan *Server Actions* di sisi server.
4. **Menerapkan kontrol kepemilikan data.** Memastikan pengguna tidak dapat membaca, mengubah, atau menghapus objek milik pengguna lain tanpa kewenangan. Pemeriksaan harus dilakukan di server, bukan hanya melalui antarmuka.
5. **Melakukan identifikasi risiko keamanan.** Mengidentifikasi minimal lima kategori **OWASP Top 10:2025** yang relevan dengan produk dan memetakan ancaman, kontrol mitigasi, serta bukti implementasinya.
6. **Menerapkan kontrol keamanan.** Mengimplementasikan mitigasi yang sesuai dengan risiko aplikasi, khususnya perlindungan akses, validasi masukan, pengelolaan sesi, dan konfigurasi layanan.
7. **Melaksanakan pengujian keamanan.** Menguji akses tanpa sesi, akses menggunakan peran yang tidak sesuai, serta akses terhadap data milik pengguna lain.
8. **Menyusun dokumentasi keamanan.** Mendokumentasikan risiko, kontrol, bukti pengujian, keterbatasan, dan risiko residual pada `docs/keamanan.md`.

---

## Ketentuan Pengujian

- Pengujian API dilakukan secara otomatis menggunakan **Vitest** terhadap minimal lima *endpoint* yang dikembangkan.
- Untuk memperoleh nilai penuh pada kriteria pengujian *endpoint*, seluruh pengujian otomatis harus lulus, termasuk pengujian respons kesalahan.
- Pengujian keamanan mencakup kondisi tanpa autentikasi, peran tanpa izin, dan akses terhadap objek pengguna lain.
- Setiap pengujian harus memuat **skenario**, **hasil yang diharapkan**, **hasil aktual**, dan **status keberhasilan**.
- Pengujian fitur inti dan kontrol akses dapat menggunakan **Vitest** dan **Playwright** sesuai kebutuhan pengujian.
- Setiap penolakan akses harus menghasilkan respons yang sesuai dan tidak membocorkan informasi sensitif.
- Pengujian keamanan hanya dilakukan terhadap aplikasi dan lingkungan pengujian milik mahasiswa sendiri.
- Seluruh pengujian menggunakan **data sintetis**. Penggunaan data pribadi nyata tidak diperbolehkan.

---

## Ketentuan Keberlanjutan Produk

- Tugas dikerjakan secara individu menggunakan produk dan *repository* GitHub yang sama sejak Milestone 1.
- Pengembangan versi `v0.3` harus mempertahankan fungsi utama dari Milestone 1 dan Milestone 2.
- API, layanan eksternal, dan mekanisme keamanan harus mendukung kebutuhan nyata produk, bukan implementasi yang berdiri sendiri.
- Mahasiswa dapat menyempurnakan struktur aplikasi, database, dan antarmuka apabila diperlukan untuk mendukung integrasi.
- Kredensial, API key, token, dan informasi rahasia tidak boleh disimpan dalam *repository*. Gunakan *environment variables* dan sertakan contoh konfigurasi tanpa nilai rahasia.
- Implementasi keamanan harus mempertimbangkan kebutuhan aplikasi, tingkat risiko, serta kemampuan pengujian dan pemeliharaan produk.
- Hasil pengembangan Milestone 3 menjadi dasar penyempurnaan, *deployment*, dan evaluasi produk pada Final Project.

---

## Checklist Bukti Pengerjaan

- [ ] *Repository* GitHub yang memuat *source code* lengkap produk `v0.3`.
- [ ] `README` yang diperbarui dengan perkembangan fitur, arsitektur aplikasi, integrasi layanan, konfigurasi, dan petunjuk menjalankan serta menguji produk.
- [ ] Dokumentasi RESTful API pada `docs/api/openapi.yaml` yang sesuai dengan implementasi.
- [ ] *Source code* dan laporan pengujian otomatis *endpoint* menggunakan **Vitest**.
- [ ] Bukti integrasi layanan eksternal, termasuk keberhasilan permintaan dan penanganan kondisi kesalahan.
- [ ] Dokumentasi autentikasi, matriks hak akses minimal dua peran, serta penerapan kontrol kepemilikan objek.
- [ ] Dokumentasi minimal lima kategori risiko keamanan dan mitigasinya pada `docs/keamanan.md`.
- [ ] Laporan pengujian keamanan, termasuk penolakan akses tanpa sesi, peran tidak sesuai, dan akses terhadap objek milik pengguna lain.
- [ ] Dokumentasi keterbatasan implementasi dan risiko residual yang masih perlu ditangani pada Final Project.

---

## Cara Mengumpulkan

1. *Commit* dan *push* seluruh hasil pengembangan Milestone 3 ke *repository* GitHub individu yang digunakan pada Milestone 1 dan Milestone 2.
2. Buat tag rilis `v0.3` pada *commit* hasil akhir Milestone 3.
3. Pastikan *source code*, `README`, dokumentasi OpenAPI, dokumentasi keamanan, matriks akses, dan hasil pengujian tersedia dalam *repository*.
4. Tuliskan tautan *repository* GitHub dan nama tag `v0.3` melalui kolom teks daring Moodle.
5. Bagian A dan Bagian B dikumpulkan sebagai satu kesatuan produk melalui satu *repository* dan satu tag rilis.

---

## Daftar Checkpoint Menuju Tugas 3 (Formatif)

> **Catatan:** Seluruh *checkpoint* bersifat **formatif (tanpa bobot, tidak menambah nilai)** dengan umpan balik mengacu pada RPS Pengembangan Aplikasi Web (`052355`) Revisi 1.

### 1. Checkpoint 3A — Rancangan API dan OpenAPI (Formatif)
- **Pekan:** 9 · **Sifat:** Formatif, tanpa bobot, tidak menambah nilai
- **Jadwal:** Opened: Saturday, 14 November 2026, 5:00 AM · Due: Sab 21 Nov 2026, 04.59 WIB *(Saturday, 21 November 2026, 4:59 AM)*
- **Yang dikerjakan:**
  - [ ] Daftar *endpoint* yang diturunkan dari kebutuhan produk.
  - [ ] Draf `docs/api/openapi.yaml`.
  - [ ] Layanan eksternal pilihan (gratis atau *sandbox*) dan alasannya.
  - [ ] Kontrak antarmuka dengan komponen Kriptografi atau KKS bila berbeda bahasa atau layanan.
- **Yang dikumpulkan:** Tautan *repository* dan berkas rancangan.
- **Umpan balik & Bahan:** Umpan balik diberikan dengan rubrik singkat. Bahan: Ruang Belajar Pekan 9.

---

### 2. Checkpoint Prototipe 3A — Endpoint dan Uji API (Formatif)
- **Pekan:** 10 · **Sifat:** Formatif, tanpa bobot, tidak menambah nilai
- **Jadwal:** Opened: Saturday, 21 November 2026, 5:00 AM · Due: Sab 28 Nov 2026, 04.59 WIB *(Saturday, 28 November 2026, 4:59 AM)*
- **Yang dikerjakan:**
  - [ ] Minimal lima *endpoint* berjalan.
  - [ ] Pengujian otomatis dengan **Vitest** untuk kasus normal dan galat.
  - [ ] Penanganan kegagalan layanan eksternal (*timeout*, *fallback*).
- **Yang dikumpulkan:** Tautan *repository* dan keluaran pengujian.
- **Umpan balik & Bahan:** Umpan balik diberikan dengan rubrik singkat. Bahan: Ruang Belajar Pekan 10.
- **Status Pengumpulan:** No attempt · Not graded · *Overdue by 16 days 16 hours*

**Rubrik Checkpoint Prototipe 3A (RPS PAW 052355 Revisi 1 — Umpan Balik):**

| Kriteria | 0 Poin | Poin Menengah | Poin Penuh |
| :--- | :--- | :--- | :--- |
| **Kesesuaian hasil dengan instruksi** *(maks. 2)* | Luaran tidak dikumpulkan atau tidak sesuai instruksi. | **1 poin:** Sebagian luaran sesuai instruksi. | **2 poin:** Seluruh luaran dikumpulkan dan sesuai instruksi. |
| **Ketepatan penjelasan** *(maks. 2)* | Penjelasan tidak ada atau keliru. | **1 poin:** Penjelasan ada, tetapi belum menjelaskan alasan teknis. | **2 poin:** Penjelasan tepat dan menyertakan alasan teknis. |
| **Kualitas revisi terhadap keluaran AI** *(maks. 1)* | Keluaran AI dipakai tanpa diperiksa atau direvisi. | **0.5 poin:** Revisi dilakukan pada sebagian kecil keluaran AI. | **1 poin:** Keluaran AI diperiksa, diperbaiki, dan perubahannya dicatat pada `AI_LOG.md`. |

---

### 3. Checkpoint 3B — Matriks Akses dan Rancangan Autentikasi (Formatif)
- **Pekan:** 11 · **Sifat:** Formatif, tanpa bobot, tidak menambah nilai
- **Jadwal:** Opened: Saturday, 28 November 2026, 5:00 AM · Due: Sab 5 Des 2026, 04.59 WIB *(Saturday, 5 December 2026, 4:59 AM)*
- **Yang dikerjakan:**
  - [ ] Matriks akses untuk minimal dua peran.
  - [ ] Pilihan pustaka autentikasi (**Better Auth 1.x** atau **Auth.js v5**) dan alasannya.
  - [ ] Rencana pemeriksaan sesi dan izin di *Data Access Layer*, *Server Actions*, dan *Route Handlers*.
- **Yang dikumpulkan:** Tautan *repository* (cabang `checkpoint-3b`) dan matriks akses.
- **Umpan balik & Bahan:** Umpan balik diberikan dengan rubrik singkat. Bahan: Ruang Belajar Pekan 11.
- **Status Pengumpulan:** No attempt · Not graded · *Overdue by 9 days 16 hours*

**Rubrik Checkpoint 3B (RPS PAW 052355 Revisi 1 — Umpan Balik):**

| Kriteria | 0 Poin | Poin Menengah | Poin Penuh |
| :--- | :--- | :--- | :--- |
| **Kesesuaian hasil dengan instruksi** *(maks. 2)* | Luaran tidak dikumpulkan atau tidak sesuai instruksi. | **1 poin:** Sebagian luaran sesuai instruksi. | **2 poin:** Seluruh luaran dikumpulkan dan sesuai instruksi. |
| **Ketepatan penjelasan** *(maks. 2)* | Penjelasan tidak ada atau keliru. | **1 poin:** Penjelasan ada, tetapi belum menjelaskan alasan teknis. | **2 poin:** Penjelasan tepat dan menyertakan alasan teknis. |
| **Kualitas revisi terhadap keluaran AI** *(maks. 1)* | Keluaran AI dipakai tanpa diperiksa atau direvisi. | **0.5 poin:** Revisi dilakukan pada sebagian kecil keluaran AI. | **1 poin:** Keluaran AI diperiksa, diperbaiki, dan perubahannya dicatat pada `AI_LOG.md`. |

---

## Ringkasan Peta Berkas & Luaran Utama

| Bagian | Tahap / Checkpoint | Berkas / Artifak Utama | Fokus Evaluasi |
| :---: | :--- | :--- | :--- |
| **Bagian A** | CP 3A (Pekan 9) | `docs/api/openapi.yaml`, daftar *endpoint*, pilihan layanan eksternal, kontrak antarmuka | Rancangan RESTful API, OpenAPI, & integrasi layanan eksternal / Kriptografi / KKS |
| **Bagian A** | CP Prototipe 3A (Pekan 10) | Route Handlers (min. 5 *endpoint*), RFC 9457 error handler, tes Vitest | Implementasi API, penanganan *timeout*/*fallback* layanan eksternal, & uji otomatis |
| **Bagian B** | CP 3B (Pekan 11) | Cabang `checkpoint-3b`, matriks akses, rancangan autentikasi (Better Auth 1.x / Auth.js v5) | RBAC minimal 2 peran & proteksi DAL, Server Actions, dan Route Handlers |
| **Bagian B** | Tugas 3 Final (Pekan 13) | `docs/keamanan.md`, laporan pengujian keamanan (Vitest / Playwright) | Minimal 5 kategori OWASP Top 10:2025, uji akses tidak sah & kepemilikan objek, risiko residual |
| **Umum** | Tugas 3 Final (Pekan 13) | `README.md`, `.env.example`, `AI_LOG.md`, tag GitHub `v0.3` | Keberlanjutan produk dari `v0.2`, tanpa *secrets* di repo, & dokumentasi lengkap |

---

## Ketentuan Penilaian Tugas 3 (100 Poin)

Penilaian dilakukan berdasarkan *source code*, hasil implementasi, dokumentasi teknis, dan laporan pengujian yang tersedia pada *repository* GitHub. Total nilai adalah **100 poin**, terdiri atas **Bagian A (50 poin)** dan **Bagian B (50 poin)**.

### Bagian A — API dan Integrasi Layanan (50 Poin)

| Kode | Kriteria | Poin | Indikator Penilaian |
| :---: | :--- | :---: | :--- |
| **A1** | **Desain API** | 15 | Kesesuaian desain *resource* dan *endpoint* dengan kebutuhan produk, penggunaan metode HTTP, *status code*, standar kesalahan **RFC 9457**, dan alasan desain. |
| **A2** | **Endpoint dan Pengujian** | 15 | Keberhasilan minimal lima *endpoint*, kelengkapan pengujian otomatis **Vitest**, serta penanganan kasus normal dan kesalahan. |
| **A3** | **Integrasi Layanan** | 10 | Relevansi layanan eksternal terhadap fungsi produk, keberhasilan integrasi, penanganan *loading* dan kegagalan, serta pengelolaan konfigurasi secara aman. |
| **A4** | **Dokumentasi API** | 10 | Kelengkapan dan validitas OpenAPI (`docs/api/openapi.yaml`), kesesuaian dokumentasi dengan implementasi, serta keterlacakan *endpoint* dan hasil pengujian. |
| | **Total Bagian A** | **50** | |

### Bagian B — Autentikasi dan Keamanan (50 Poin)

| Kode | Kriteria | Poin | Indikator Penilaian |
| :---: | :--- | :---: | :--- |
| **B1** | **Autentikasi dan Otorisasi** | 15 | Implementasi autentikasi, minimal dua peran, perlindungan rute dan *endpoint*, *Server Actions*, serta kontrol kepemilikan objek. |
| **B2** | **Risiko dan Mitigasi** | 15 | Identifikasi minimal lima kategori **OWASP Top 10:2025** yang relevan, pemetaan ancaman, kontrol keamanan, bukti penerapan, dan alasan pemilihan mitigasi. |
| **B3** | **Pengujian Keamanan** | 15 | Keberhasilan pengujian fitur inti, penolakan akses tidak sah, kesesuaian respons sistem, serta analisis hasil pengujian. |
| **B4** | **Dokumentasi Keamanan** | 5 | Kelengkapan dokumentasi konfigurasi, kontrol keamanan, keterbatasan, dan risiko residual pada `docs/keamanan.md`. |
| | **Total Bagian B** | **50** | |

> **Catatan Penting:** Milestone 3 bukan tugas membuat aplikasi atau proyek keamanan baru. Mahasiswa wajib melanjutkan produk individu dari `v0.2` menjadi `v0.3` melalui integrasi API, layanan eksternal, autentikasi, otorisasi, dan pengujian keamanan. Seluruh hasil pengembangan harus tetap mendukung kebutuhan utama produk dan menjadi bagian dari Final Project. Penilaian dilakukan melalui *repository* GitHub dan bukti pengujian tanpa demonstrasi atau presentasi individual.

---

## Status Pengumpulan (*Submission Status*)

| Status | Keterangan |
| :--- | :--- |
| **Submission status** | No attempt |
| **Grading status** | Not graded |
| **Time remaining** | 5 days 2 hours *(per 14 Desember 2026)* |

---

## Bahan Pendukung

- Ruang Belajar Pekan 13
- Ruang Belajar Pekan 12
- Ruang Belajar Pekan 11
- Ruang Belajar Pekan 10
- Ruang Belajar Pekan 9
- Repository, Milestone, dan Pengumpulan
- Kebijakan Penggunaan AI
