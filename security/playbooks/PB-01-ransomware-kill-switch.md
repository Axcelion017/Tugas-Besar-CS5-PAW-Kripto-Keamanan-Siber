# Playbook IR PB-01: Serangan Ransomware & Isolasi Kill-Switch Faskes

- **Pemicu Deteksi**: `RULE-04` (`QUARANTINE_FASKES`, lonjakan `HMAC_MISMATCH` massal pada `/api/v1/sync/outbox`, atau laporan indikasi ransomware dari faskes mitra).
- **Klasifikasi Keparahan**: **SEV-1 (CRITICAL)** — Target Respon Awal <= 15 menit.
- **Target RTO / RPO**: **RTO <= 15 menit** (pemulihan PostgreSQL & pengembalian layanan non-terdampak; PWA *Offline-First* `RTO = 0 detik` untuk stasiun kerja sehat), **RPO <= 24 jam** (snapshot harian terenkripsi) / **0 transaksi** untuk antrean *outbox* IndexedDB lokal.
- **Kerangka Acuan**: NIST SP 800-61 Rev. 3 & UU PDP Pasal 46 (notifikasi <= 3x24 jam).

## 0. Peran (*Roles*) & Titik Keputusan (*Decision Points*)
- **Peran**:
  - **Incident Commander (Admin Regulator)**: Memutuskan aktivasi Kill-Switch faskes, koordinasi pencabutan kunci, dan pelaporan UU PDP Pasal 46.
  - **Security & Infra Operator (DevSecOps)**: Mengekspor log SIEM (`integrityDigestSha256`), memverifikasi isolasi jaringan, menjalankan restore DB, dan memutar rahasia env.
  - **Clinical Liaison (Kepala Poli / Dokter DPJP)**: Mengalihkan stasiun kerja klinis sehat ke mode *Offline-First* PWA dan menerbitkan kunci `Ed25519` baru pasca-pemulihan.
- **Decision Points**:
  - **DP-1 (T+5m — Isolasi Faskes)**: *Apakah anomali sinkronisasi/ransomware terkonfirmasi berasal dari 1 faskes atau lintas faskes?* Jika 1 faskes -> aktifkan `QUARANTINED` khusus faskes tersebut; jika lintas faskes -> hentikan `gateway` sementara dan evaluasi restore DB.
  - **DP-2 (T+15m — Restore vs Lanjut Operasi)**: *Apakah integritas tabel PostgreSQL terdampak?* Jika ya -> jalankan `scripts/backup-restore-test.sh` / prosedur restore snapshot bersih; jika tidak -> lanjutkan eradikasi kredensial tanpa rollback DB.
  - **DP-3 (T+24h — Notifikasi UU PDP)**: *Apakah ada indikasi eksfiltrasi data pribadi pasien?* Jika ya -> wajib kirim notifikasi tertulis <= 3x24 jam (UU PDP Pasal 46).

## 1. Preparation & Identification
1. Buka konsol `/admin/siem-monitor` atau panggil `GET /api/v1/audit-logs?severity=CRITICAL`.
2. Identifikasi `faskesId`, `actorId`, `ipAddress`, dan rentang waktu UTC anomali sinkronisasi atau modifikasi massal.

## 2. Containment (Isolasi Seketika — <= 5 Menit)
1. **Aktifkan Faskes Kill-Switch**: Melalui `/admin/faskes` atau `PATCH /api/v1/faskes/{id}/quarantine` dengan body `{"status":"QUARANTINED","reason":"Indikasi ransomware/kompromi node faskes"}`.
   - Efek langsung: Seluruh operasi penulisan RME (`POST /api/v1/medical-records`), addendum, booking, rujukan, Break-Glass, dan sinkronisasi outbox dari faskes tersebut diblokir otomatis dengan HTTP `403`.
2. **Cabut Sesi & Kunci Terkait**: Cabut sesi Better Auth akun terdampak di tabel `sessions`, dan tandai kunci `Ed25519` dokter pada faskes terinfeksi sebagai `COMPROMISED` (dengan `compromisedAt` sesuai waktu awal infeksi).
3. **Preservasi Bukti**: Ekspor log SIEM melalui `GET /api/v1/audit-logs` dan simpan `integrityDigestSha256` beserta arsip `logs/jagamedis-security.jsonl`.

## 3. Eradication & Recovery
1. Verifikasi integritas PostgreSQL; bila terjadi kerusakan logis, jalankan pemulihan terverifikasi dari snapshot bersih terakhir mengikuti [`security/backup-restore.md`](../backup-restore.md) (`RTO <= 15 menit`, `RPO <= 24 jam`).
2. Putar kredensial (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `SIGNING_KEY_WRAP_SECRET`) dan terbitkan kunci `Ed25519` baru (`v+1`) bagi dokter setelah workstation faskes dinyatakan bersih.
3. Pulihkan status faskes ke `ACTIVE` melalui `PATCH /api/v1/faskes/{id}/quarantine` dan pantau log selama 48 jam.

## 4. Post-Incident & Kepatuhan UU PDP
1. Jika terdapat indikasi kebocoran data pribadi pasien, susun pemberitahuan tertulis maksimal **3x24 jam** ke subjek data & otoritas PDP (UU PDP Pasal 46).
2. Lakukan evaluasi pasca-insiden dan perbarui ambang aturan di `security/detection/rules.json`.
