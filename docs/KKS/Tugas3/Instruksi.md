# Tugas 3: Keamanan Jaringan dan Data serta Deteksi dan Respons Insiden

| Informasi | Detail |
| :--- | :--- |
| **Pekan** | Pekan 13 |
| **Bobot Penilaian** | 20% |
| **Sub-CPMK** | Sub-CPMK 4, 5 |
| **Dibuka (Opened)** | Monday, 5 October 2026, 12:00 AM |
| **Tenggat (Due)** | Minggu, 20 Desember 2026, 23.59 WIB *(Sunday, 20 December 2026, 11:59 PM)* |

> **Ringkasan:** Satu pengumpulan untuk dua bagian. **Bagian A** membuktikan kontrol jaringan dan data; **Bagian B** membuktikan produk mampu mendeteksi serangan dan pulih dari insiden.

---

## Yang Dikerjakan

### Bagian A — Kontrol Jaringan & Data
1. **Hardening Jaringan, TLS, Secrets, Data & Backup:** Firewall dan segmentasi, layanan internal tertutup, TLS tanpa protokol usang, tidak ada *secrets* di riwayat Git, klasifikasi dan perlindungan data, serta uji pemulihan *backup* dengan waktu tercatat.
2. **Analisis Risiko Prioritas:** Bandingkan hasil uji sebelum dan sesudah terhadap risiko prioritas; tulis risiko yang turun, yang tersisa, dan alasannya.

### Bagian B — Deteksi & Respons Insiden
3. **Logging & Deteksi:** Log terpusat dengan waktu tersinkron dan minimal tiga skenario serangan yang memicu peringatan.
4. **Analisis Peringatan:** Pilah peringatan menjadi *true positive* dan *false positive* berdasarkan bukti log; setel aturan bila perlu.
5. **Playbook & Simulasi Insiden:** *Playbook* dengan peran, *decision point*, penahanan, pemulihan, dan target RTO/RPO; satu simulasi insiden dari deteksi sampai pemulihan beserta evaluasinya.

### Finalisasi & Demonstrasi
6. Beri penanda (*tag*) `sec-0.3` dan siapkan demonstrasi Bagian A dan B.

---

## Yang Dikumpulkan (Tugas 3 Final)

Teks daring (*online text*) yang memuat:
- Tautan *repository*
- Penanda (*tag*) `sec-0.3`
- *Hash commit*
- Daftar berkas utama Bagian A dan B

---

## Daftar Checkpoint 1–4 Menuju Tugas 3

> **Catatan:** Seluruh *checkpoint* bersifat **formatif (tidak dinilai)** untuk memeriksa sebagian Tugas 3 lebih awal agar bagian yang perlu diperbaiki bisa ditindaklanjuti sebelum pengumpulan tunggal di akhir pekan 13.

### Checkpoint 1 Tugas 3: Firewall, Segmentasi, dan TLS
- **Pekan:** Pekan 9 · *Formatif, tidak dinilai* · *Menuju Tugas 3* · *(Bagian A)*
- **Yang diperiksa:**
  - [ ] Aturan `ufw` dan hasil pemindaian port sebelum–sesudah (`firewall-rules.md`, `scan-before.txt`, `scan-after.txt`).
  - [ ] Jaringan Compose: `app` dan `db` hanya di jaringan internal.
  - [ ] Hasil pemeriksaan TLS di `tls-check.txt`: hanya TLS 1.2/1.3, HSTS aktif.
- **Yang dikumpulkan:** Teks daring berisi tautan commit dan satu kalimat tentang bagian yang paling Anda ragukan.

```text
Repository : https://github.com/<nim>/<produk>
Commit     : <hash pendek>
Berkas     : security/<nama-berkas>
```

---

### Checkpoint 2 Tugas 3: Secrets, Perlindungan Data, Backup, dan Pemulihan
- **Pekan:** Pekan 10 · *Formatif, tidak dinilai* · *Menuju Tugas 3* · *(Bagian A)*
- **Yang diperiksa:**
  - [ ] `data-classification.md`: kelas setiap data dan perlindungannya.
  - [ ] `secrets.md` dan `gitleaks.json`: lokasi *secrets*, cara rotasi, dan hasil pemindaian riwayat Git.
  - [ ] `backup-restore.md`: jadwal *backup*, lokasi salinan, dan satu uji *restore* dengan waktu tercatat.
- **Yang dikumpulkan:** Teks daring berisi tautan commit dan satu kalimat tentang bagian yang paling Anda ragukan.

```text
Repository : https://github.com/<nim>/<produk>
Commit     : <hash pendek>
Berkas     : security/<nama-berkas>
```

---

### Checkpoint 3 Tugas 3: Security Logging dan Aturan Deteksi
- **Pekan:** Pekan 12 · *Formatif, tidak dinilai* · *Menuju Tugas 3* · *(Bagian B)*
- **Yang diperiksa:**
  - [ ] Log aplikasi dan sistem terkumpul terpusat dengan waktu tersinkron.
  - [ ] Minimal tiga aturan deteksi di `security/detection/` beserta skrip simulasinya.
  - [ ] `alerts-analysis.md`: peringatan yang muncul, dipilah *true positive* dan *false positive*.
- **Yang dikumpulkan:** Teks daring berisi tautan commit dan satu kalimat tentang bagian yang paling Anda ragukan.

```text
Repository : https://github.com/<nim>/<produk>
Commit     : <hash pendek>
Berkas     : security/<nama-berkas>
```

---

### Checkpoint 4 Tugas 3: Gladi Tabletop
- **Pekan:** Pekan 13 · *Formatif, tidak dinilai* · *Menuju Tugas 3* · *(Bagian B)*
- **Pelaksanaan:** Gladi dilakukan di kelas bersama kelompok kecil.
- **Yang diperiksa:**
  - [ ] Playbook di `security/playbooks/` dengan peran, *decision point*, penahanan, dan pemulihan.
  - [ ] `bcp.md` dengan target RTO dan RPO yang masuk akal untuk produk Anda.
  - [ ] Catatan gladi di `tabletop-report.md`: kronologi, keputusan, dan perbaikan yang muncul.
- **Yang dikumpulkan:** Teks daring berisi tautan commit dan satu kalimat tentang bagian yang paling Anda ragukan.

```text
Repository : https://github.com/<nim>/<produk>
Commit     : <hash pendek>
Berkas     : security/<nama-berkas>
```

---

## Ringkasan Berkas Utama per Bagian & Checkpoint

| Bagian | Checkpoint | Berkas / Direktori | Fokus Bukti |
| :---: | :---: | :--- | :--- |
| **Bagian A** | CP 1 (Pekan 9) | `security/firewall-rules.md`, `security/scan-before.txt`, `security/scan-after.txt` | Aturan `ufw` & hasil pemindaian port sebelum–sesudah |
| **Bagian A** | CP 1 (Pekan 9) | `compose.yaml` (konfigurasi jaringan) | Segmentasi jaringan Compose (`app` & `db` di jaringan internal) |
| **Bagian A** | CP 1 (Pekan 9) | `security/tls-check.txt` | Hanya TLS 1.2/1.3, tanpa protokol usang, HSTS aktif |
| **Bagian A** | CP 2 (Pekan 10) | `security/data-classification.md` | Klasifikasi data dan kontrol perlindungannya |
| **Bagian A** | CP 2 (Pekan 10) | `security/secrets.md`, `security/gitleaks.json` | Lokasi *secrets*, rotasi, & riwayat Git bersih |
| **Bagian A** | CP 2 (Pekan 10) | `security/backup-restore.md` | Jadwal *backup*, lokasi salinan, & uji *restore* dengan waktu tercatat |
| **Bagian A** | Tugas 3 Final | Analisis risiko sebelum–sesudah | Perbandingan risiko prioritas (risiko turun, tersisa, & alasannya) |
| **Bagian B** | CP 3 (Pekan 12) | `security/detection/` | Minimal 3 aturan deteksi & skrip simulasi serangan + log terpusat tersinkron |
| **Bagian B** | CP 3 (Pekan 12) | `security/alerts-analysis.md` | Pemilahan *true positive* / *false positive* & penyetelan aturan |
| **Bagian B** | CP 4 (Pekan 13) | `security/playbooks/` | Playbook incident response (peran, *decision point*, penahanan, pemulihan) |
| **Bagian B** | CP 4 (Pekan 13) | `security/bcp.md` | Target RTO & RPO yang rasional bagi produk |
| **Bagian B** | CP 4 (Pekan 13) | `security/tabletop-report.md` | Catatan gladi/simulasi insiden (kronologi, keputusan, evaluasi RTO/RPO, perbaikan) |

---

## Rubrik Penilaian Tugas 3

### Rubrik Bagian A (50 Poin)

| Kriteria | Poin | Level | Bukti atau Kondisi Berhasil |
| :--- | :---: | :---: | :--- |
| Firewall, segmentasi, TLS, dan secrets | 20 | C3 | Hanya layanan yang diperlukan terbuka; layanan internal tidak terekspos; TLS tanpa protokol usang; tidak ada secrets pada riwayat repository. |
| Perlindungan data, backup, dan pemulihan | 10 | C3 | Data diklasifikasikan dan dilindungi sesuai kelasnya; minimal satu uji pemulihan berhasil dengan waktu pemulihan tercatat. |
| Analisis hasil uji terhadap risiko prioritas | 20 | C4 | Perbandingan sebelum–sesudah menunjukkan risiko yang turun, risiko yang tersisa, dan alasannya. |
| **Total** | **50** | | |

### Rubrik Bagian B (50 Poin)

| Kriteria | Poin | Level | Bukti atau Kondisi Berhasil |
| :--- | :---: | :---: | :--- |
| Security logging dan aturan deteksi | 15 | C3 | Log terpusat dengan waktu tersinkron; minimal tiga skenario serangan memicu peringatan. |
| Analisis peringatan | 10 | C4 | Peringatan dipilah menjadi true positive dan false positive berdasarkan bukti log; aturan disetel bila perlu. |
| Playbook incident response | 10 | C3 | Playbook memuat peran, decision point, langkah penahanan dan pemulihan, serta target RTO/RPO. |
| Simulasi insiden dan evaluasi pascainsiden | 15 | C5 | Simulasi terdokumentasi dari deteksi hingga pemulihan; ketercapaian RTO/RPO dinilai dan menghasilkan perbaikan konkret. |
| **Total** | **50** | | |

---

## Checklist Sebelum Mengumpulkan

- [ ] Hasil *checkpoint* 1–4 sudah ditindaklanjuti.
- [ ] `nmap` dari laptop tidak menemukan port `3000` atau `5432`; `gitleaks` pada riwayat penuh bersih.
- [ ] Tiga skenario deteksi bisa dipicu ulang saat demonstrasi.
- [ ] Penanda (*tag*) `sec-0.3` sudah dibuat dan didorong ke *repository*.

**Referensi & Catatan:**
- **Panduan lengkap:** Panduan Tugas 3
- **Bahan:** Ruang Belajar pekan 9–13
- **Catatan:** Pengumpulan ditutup tepat pada tenggat.

---

## Status Pengumpulan (*Submission Status*)

| Status | Keterangan |
| :--- | :--- |
| **Submission status** | No attempt |
| **Grading status** | Not graded |
| **Time remaining** | 6 days 3 hours |

---

## Detail Kriteria Penilaian (*Grading Criteria*)

> Acuan RPS final. Lima tingkat: **0%**, **40%**, **60%**, **80%**, dan **100%** dari poin kriteria. Nilai tugas pada skala **0–100**; Moodle menormalisasi jumlah poin secara otomatis.

### 1. Firewall, segmentasi, TLS, dan secrets (20 poin; C3)
**Acuan keberhasilan penuh:** Hanya layanan yang diperlukan terbuka; layanan internal tidak terekspos; TLS tanpa protokol usang; tidak ada secrets pada riwayat repository.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 8 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 12 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 16 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 20 | Hanya layanan yang diperlukan terbuka; layanan internal tidak terekspos; TLS tanpa protokol usang; tidak ada secrets pada riwayat repository. |

### 2. Perlindungan data, backup, dan pemulihan (10 poin; C3)
**Acuan keberhasilan penuh:** Data diklasifikasikan dan dilindungi sesuai kelasnya; minimal satu uji pemulihan berhasil dengan waktu pemulihan tercatat.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 4 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 6 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 8 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 10 | Data diklasifikasikan dan dilindungi sesuai kelasnya; minimal satu uji pemulihan berhasil dengan waktu pemulihan tercatat. |

### 3. Analisis hasil uji terhadap risiko prioritas (20 poin; C4)
**Acuan keberhasilan penuh:** Perbandingan sebelum–sesudah menunjukkan risiko yang turun, risiko yang tersisa, dan alasannya.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 8 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 12 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 16 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 20 | Perbandingan sebelum–sesudah menunjukkan risiko yang turun, risiko yang tersisa, dan alasannya. |

### 4. Security logging dan aturan deteksi (15 poin; C3)
**Acuan keberhasilan penuh:** Log terpusat dengan waktu tersinkron; minimal tiga skenario serangan memicu peringatan.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 6 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 9 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 12 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 15 | Log terpusat dengan waktu tersinkron; minimal tiga skenario serangan memicu peringatan. |

### 5. Analisis peringatan (10 poin; C4)
**Acuan keberhasilan penuh:** Peringatan dipilah menjadi true positive dan false positive berdasarkan bukti log; aturan disetel bila perlu.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 4 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 6 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 8 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 10 | Peringatan dipilah menjadi true positive dan false positive berdasarkan bukti log; aturan disetel bila perlu. |

### 6. Playbook incident response (10 poin; C3)
**Acuan keberhasilan penuh:** Playbook memuat peran, decision point, langkah penahanan dan pemulihan, serta target RTO/RPO.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 4 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 6 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 8 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 10 | Playbook memuat peran, decision point, langkah penahanan dan pemulihan, serta target RTO/RPO. |

### 7. Simulasi insiden dan evaluasi pascainsiden (15 poin; C5)
**Acuan keberhasilan penuh:** Simulasi terdokumentasi dari deteksi hingga pemulihan; ketercapaian RTO/RPO dinilai dan menghasilkan perbaikan konkret.

| Tingkat | Poin | Deskripsi |
| :---: | :---: | :--- |
| 0% | 0 | Tidak dikerjakan atau tidak ada bukti yang dapat dinilai. |
| 40% | 6 | Bukti parsial dan belum cukup mendukung sebagian besar indikator. |
| 60% | 9 | Sebagian besar unsur telah dikerjakan, tetapi masih terdapat kekurangan penting pada bukti atau konsistensi hasil. |
| 80% | 12 | Hampir seluruh indikator terpenuhi dengan bukti yang relevan; masih terdapat kekurangan kecil yang dijelaskan. |
| 100% | 15 | Simulasi terdokumentasi dari deteksi hingga pemulihan; ketercapaian RTO/RPO dinilai dan menghasilkan perbaikan konkret. |
