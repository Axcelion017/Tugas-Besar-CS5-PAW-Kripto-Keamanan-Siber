# Playbook IR PB-03: Manipulasi Kriptografi (HMAC/Ed25519) & Kompromi Kunci Dokter

- **Pemicu Deteksi**: `RULE-03` (`HMAC_MISMATCH` atau `SIGNATURE_INVALID` — zero-tolerance `>= 1`) atau laporan kompromi kunci `Ed25519` (`KEY_REVOKED` mode `COMPROMISED`).
- **Klasifikasi Keparahan**: **SEV-1 (CRITICAL)** — Target Respon Awal <= 10 menit.
- **Target RTO / RPO**: **RTO <= 10 menit** (pencabutan kunci `COMPROMISED` + pencabutan sesi dokter + penerbitan kunci `v+1`), **RPO <= 15 menit** (seluruh RME sah sebelum `compromisedAt` tetap utuh dan terverifikasi historis `VERIFIED_PRE_COMPROMISE`; perbaikan data rusak lewat snapshot backup/addendum tanpa kehilangan riwayat).

## 0. Peran (*Roles*) & Titik Keputusan (*Decision Points*)
- **Peran**:
  - **Dokter DPJP Pemilik Kunci (`nakes`)**: Melaporkan dugaan kompromi stasiun kerja, mengeksekusi pencabutan kunci di `/nakes/kunci-digital`, dan menerbitkan kunci baru `v+1` serta addendum resmi pasca-pemulihan.
  - **Admin Regulator (`admin`)**: Melakukan pencabutan darurat kunci dokter dari `/admin/verifikasi-kyd` bila dokter tidak dapat mengakses akun, serta mengaudit log `SIGNATURE_INVALID`/`KEY_REVOKED` di `/admin/siem-monitor`.
  - **Security & DB Operator**: Membandingkan baris RME/rujukan terdampak terhadap backup terverifikasi (`security/backup-restore.md`) dan memutar `SIGNING_KEY_WRAP_SECRET` (KEK) jika kebocoran menyentuh level server.
- **Decision Points**:
  - **DP-1 (T+5m — Sumber Anomali)**: *Apakah kegagalan disebabkan manipulasi data di transit/DB (`HMAC_MISMATCH`/`SIGNATURE_INVALID`) atau penyalahgunaan akun/kunci privat dokter?* Jika manipulasi transit -> blokir klien & verifikasi DB; jika kompromi kunci -> tetapkan `compromisedAt` dan cabut kunci mode `COMPROMISED`.
  - **DP-2 (T+10m — Cakupan Kompromi KEK)**: *Apakah environment server (`SIGNING_KEY_WRAP_SECRET`) ikut terkompromi?* Jika hanya 1 stasiun kerja dokter -> cukup cabut kunci dokter tersebut; jika KEK server dicurigai bocor -> rotasi KEK global dan wajibkan rotasi kunci seluruh dokter aktif.

## 1. Identification
1. Identifikasi berkas terdampak (`recordId` / `referralId`), `signingKeyId`, `actorId`, dan `timestampUtc` dari alert `RULE-03` / `/admin/siem-monitor`.
2. Tentukan jenis anomali:
   - **Kasus A (Manipulasi Payload/Ciphertext)**: `decryptMedicalRecordPayload` atau `verifyEd25519` gagal (Fail-Closed). Sistem otomatis menolak menampilkan plaintext maupun memverifikasi dokumen.
   - **Kasus B (Kompromi Kunci Privat / Sesi Dokter)**: Akun dokter digunakan oleh pihak tidak berwenang untuk menandatangani RME/rujukan palsu.

## 2. Containment
1. **Cabut Kunci dengan Waktu Kompromi (`compromisedAt`)**:
   - Dokter pemilik kunci (di `/nakes/kunci-digital`) atau Admin Regulator memanggil `revokeDoctorSigningKeyServerAction` dengan `mode: "COMPROMISED"`, menyertakan `compromisedAtIso` sesuai estimasi awal kompromi dan alasan forensik.
   - Efek langsung (`features/keys/key-policy.ts`): Seluruh dokumen yang ditandatangani pada atau sesudah `compromisedAt` otomatis ditolak (`REJECTED_COMPROMISED`), sedangkan RME historis sebelum kompromi tetap terverifikasi (`VERIFIED_PRE_COMPROMISE`) demi kontinuitas layanan klinis.
2. **Hapus Sesi Dokter**: Cabut seluruh sesi aktif di tabel `sessions` untuk `userId` dokter terkait.
3. **Bila `SIGNING_KEY_WRAP_SECRET` (KEK) Dicurigai Bocor**: Segera putar KEK di environment produksi, jalankan re-wrapping kunci, dan rotasi seluruh kunci dokter aktif.

## 3. Eradication & Recovery
1. Bandingkan baris `medical_records` / `referrals` terdampak terhadap snapshot backup terverifikasi terakhir (`security/backup-restore.md`) untuk memastikan apakah manipulasi terjadi di lapisan database atau transit.
2. Terbitkan addendum koreksi resmi (`POST /api/v1/medical-records/{id}/addenda` — jangan pernah menimpa/menghapus baris asal sesuai Permenkes 24/2022) setelah dokter membangkitkan kunci `Ed25519` versi baru (`v+1`).
3. Simpan bukti digest SIEM (`integrityDigestSha256`) untuk keperluan audit medikolegal.
