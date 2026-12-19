# Playbook IR PB-02: Serangan Brute-Force Autentikasi & Enumerasi BOLA/IDOR

- **Pemicu Deteksi**: `RULE-01` (`>= 5` kegagalan login / HTTP 429 per IP dalam 60 detik) atau `RULE-02` (`>= 3` `IDOR_BLOCKED` / `AKSES_DITOLAK` per aktor dalam 120 detik).
- **Klasifikasi Keparahan**: **SEV-2 (HIGH)** untuk brute-force; **SEV-1 (CRITICAL)** untuk enumerasi BOLA/IDOR terautentikasi.
- **Target RTO / RPO**: **RTO <= 10 menit** (pemblokiran IP / suspensi akun & pencabutan sesi Better Auth), **RPO = 0** (tanpa kehilangan data; kontrol akses menolak *Fail-Closed* `403`/`404` sebelum data terbaca).

## 0. Peran (*Roles*) & Titik Keputusan (*Decision Points*)
- **Peran**:
  - **SOC Analyst / Admin Regulator**: Memilah alert `RULE-01`/`RULE-02` (*true positive* vs *false positive*), menangguhkan akun pelaku (`SUSPENDED`), dan menutup tiket di `/admin/incident-center`.
  - **System Administrator (Host/DB)**: Menambahkan aturan `ufw deny from <IP>` pada VM `jagamedis-vm` dan menghapus baris sesi aktif pelaku pada tabel `sessions`.
  - **Pemilik Akun / Pasien Terdampak**: Mengganti kata sandi jika menjadi target *credential stuffing* dan meninjau log akses pribadi di `/pasien/audit-log`.
- **Decision Points**:
  - **DP-1 (T+5m — Triage Alert)**: *Apakah `RULE-01`/`RULE-02` berasal dari kesalahan pengguna wajar (mis. 1–2 salah ketik) atau pola enumerasi/burst berulang?* Jika pola serangan -> lanjut Containment.
  - **DP-2 (T+10m — Eskalasi Kebocoran Sesi)**: *Apakah ditemukan catatan `VIEW_RME` berhasil dari aktor/IP penyerang sebelum pemblokiran?* Jika ya -> eskalasi ke `PB-01` (evaluasi kebocoran data UU PDP); jika seluruhnya tertahan `401`/`403`/`404` -> cukup cabut sesi & tutup insiden.

## 1. Identification & Triage
1. Ambil detail log pada jendela waktu insiden menggunakan `node security/detection/evaluate-logs.mjs --input logs/jagamedis-security.jsonl` atau `/admin/siem-monitor`.
2. Bedakan penyebab:
   - **Brute-Force (`RULE-01`)**: Konfirmasi apakah sumber IP tunggal menargetkan banyak username/email atau 1 akun admin/dokter.
   - **BOLA/IDOR (`RULE-02`)**: Periksa daftar `targetResource` (mis. `REC-001`, `REC-002`, `REC-003`) dan pastikan respons aplikasi selalu `403 Forbidden` / `404 Not Found` (zero data leakage).

## 2. Containment
1. **Blokir Sumber Serangan**: Tambahkan aturan `ufw deny from <IP_PENYERANG>` pada host VM `jagamedis-vm` bila serangan berasal dari luar jaringan faskes.
2. **Isolasi Akun Pelaku / Target**:
   - Untuk pelaku BOLA terautentikasi (`actorId`), ubah `users.status = 'SUSPENDED'` dan hapus seluruh baris `sessions` miliknya di PostgreSQL agar sesi Better Auth langsung dicabut.
   - Untuk target brute-force yang dicurigai kredensialnya bocor, wajibkan reset kata sandi (Bcrypt `$2b$10$`).
3. **Verifikasi Rate Limiter**: Pastikan `lib/auth/rateLimit.ts` aktif mengembalikan HTTP `429 Too Many Requests` + header `Retry-After` serta pesan galat seragam anti-enumeration (CWE-204).

## 3. Eradication, Recovery & Lessons Learned
1. Audit jejak `VIEW_RME` dalam 24 jam terakhir milik `actorId` terkait untuk memastikan tidak ada akses sah yang disalahgunakan sebelum pemblokiran.
2. Jika pola serangan mengarah pada *distributed credential stuffing*, aktifkan mitigasi *edge rate-limiting* di Nginx gateway (`limit_req_zone`) dan prioritaskan MFA TOTP (`P-08b`).
3. Dokumentasikan tiket insiden pada `/admin/incident-center` hingga status `RESOLVED`.
