# Rancangan Kriptografi Kunci Publik & Siklus Hidup Kunci — JagaMedis (`v0.3`)

Dokumen ini memenuhi spesifikasi **Tugas 3 Kriptografi (Kriptografi Kunci Publik, Manajemen Kunci, dan Desain Sistem — Sub-CPMK 3, tag `v0.3`)** pada produk terintegrasi **JagaMedis HIS**. Seluruh komponen dibangun di atas fondasi `v0.1` dan `v0.2` (`HKDF-SHA256`, `AES-256-GCM`, `HMAC-SHA256`, validasi heksadesimal ketat Fail-Closed).

---

## Bagian A2 — Arsitektur Tanda Tangan Digital `Ed25519` & Distribusi Kunci Publik

### 1. Peran Kunci dan Pemisahan Tujuan (Key Role Separation)

| Peran Kunci | Algoritma & Ukuran | Ruang Lingkup & Pemilik | Penyimpanan & Perlindungan | Fungsi Tunggal |
| :--- | :--- | :--- | :--- | :--- |
| **Master Key Enkripsi Pasien** (`patients.encryption_key_hex`) | 256-bit CSPRNG (64 hex) -> `HKDF-SHA256` | Per Pasien | Basis data PostgreSQL + diturunkan via HKDF (`extractable: false`) menjadi `encKey` (AES-256-GCM) dan `macKey` (HMAC-SHA256) | Kerahasiaan & integritas simetris payload SOAP & citra biner (Tugas 1–2) |
| **Key Encryption Key / KEK** (`SIGNING_KEY_WRAP_SECRET`) | 256-bit (64 hex env) -> `HKDF-SHA256` | Server JagaMedis (di luar repositori & di luar DB) | Environment variable `.env` / Docker Secret (tidak pernah disimpan di Git atau dikirim ke klien) | Membungkus (*Key Wrapping*) kunci privat `Ed25519` dokter sebelum disimpan di PostgreSQL |
| **Kunci Privat Penandatangan Dokter** (`doctor_signing_keys.encrypted_private_key_hex`) | `Ed25519` PKCS#8 (256-bit seed / 32 byte) | Per Dokter DPJP (`doctor_id`, berversi `v1, v2, ...`) | Disimpan terenkripsi AEAD (`AES-256-GCM` + IV 96-bit CSPRNG + AAD `KEYWRAP\|DOCTOR:{doctorId}\|KEY:{keyId}\|ALG:ED25519`) di tabel `doctor_signing_keys`; hanya dibuka sementara di memori server saat menandatangani | Penandatanganan kriptografis non-repudiation atas RME, Addendum, & Surat Rujukan |
| **Kunci Publik Verifikasi Dokter** (`doctor_signing_keys.public_key_pem`) | `Ed25519` SPKI PEM (32 byte publik) | Publik terverifikasi per Dokter DPJP | Registri kunci publik e-KYD (`doctor_signing_keys`) terikat pada lisensi STR/SIP dokter yang telah diverifikasi Admin Regulator | Verifikasi keaslian penandatangan & integritas dokumen oleh Pasien, Staf, Faskes Tujuan, dan Admin |
| **Sidik Jari Kunci Publik** (`doctor_signing_keys.fingerprint_sha256`) | `SHA-256` (256-bit / 64 hex) atas SPKI DER | Unik global (`UNIQUE` constraint) | Ditampilkan di UI `/nakes/kunci-digital`, `/admin/verifikasi-kyd`, dan badge verifikasi RME/Rujukan | Verifikasi identitas kunci secara ringkas & deteksi penggantian kunci publik (*key substitution*) |

### 2. Mekanisme Distribusi Kunci Publik & Pengikatan Identitas (e-KYD Public Key Registry)

1. **Pendaftaran & Verifikasi Identitas Dokter (e-KYD)**: Dokter terlebih dahulu melewati verifikasi dokumen STR & SIP oleh Admin Regulator di `/admin/verifikasi-kyd` sebelum akun berstatus `VERIFIED` dan aktif di tabel `doctors`.
2. **Pembangkitan & Publikasi Kunci Publik**: Dokter membangkitkan pasangan kunci `Ed25519` melalui `/nakes/kunci-digital` (`generateDoctorSigningKeyServerAction` di `features/keys/key-lifecycle-actions.ts`). Kunci publik SPKI PEM dan `fingerprint_sha256` dicatat langsung di tabel `doctor_signing_keys` dengan relasi wajib `doctor_id -> doctors.id` (`onDelete: Restrict`).
3. **Verifikasi Pihak Penerima**: Saat Pasien membuka RME (`/pasien/rekam-medis/[recordId]`), Staf Admisi menerima Rujukan Masuk (`/staf/rujukan`), atau klien REST API memanggil `GET /api/v1/medical-records/[id]` / `GET /api/v1/referrals/[id]`, server mengambil kunci publik terikat `signing_key_id` langsung dari registri e-KYD PostgreSQL (bukan dari input klien/payload tak tepercaya), lalu memverifikasi tanda tangan `Ed25519` dan status siklus hidup kunci secara Fail-Closed.

### 3. Diagram Alur Penandatanganan, Rotasi, & Verifikasi

```mermaid
flowchart TD
    A["Dokter DPJP menerbitkan RME / Addendum / Rujukan"] --> B["Bangun Payload Kanonikal Deterministik (lib/crypto/signature.ts)"]
    B --> C["Cari Kunci Ed25519 berstatus ACTIVE di doctor_signing_keys"]
    C --> D["Unwrap Kunci Privat PKCS#8 memakai KEK (SIGNING_KEY_WRAP_SECRET) + HKDF + AES-256-GCM + AAD"]
    D --> E["Hitung Tanda Tangan Ed25519 64-byte (128 hex) via W3C Web Crypto"]
    E --> F["Simpan Dokumen + signature_hex + signing_key_id + signed_at di PostgreSQL"]

    F --> G["Verifikasi oleh Pasien / Staf / Faskes Tujuan / Admin"]
    G --> H["Ambil Kunci Publik SPKI PEM & Status Kunci dari Registri e-KYD"]
    H --> I{"verifyEd25519(canonical, sigHex, publicKeyPem)?"}
    I -- "False / Hex Rusak" --> J["TOLAK Fail-Closed + Catat SIEM SIGNATURE_INVALID (CRITICAL)"]
    I -- "True" --> K{"Evaluasi Siklus Hidup Kunci (key-policy.ts)"}
    K -- "ACTIVE" --> L["SAH: VERIFIED_ACTIVE"]
    K -- "ROTATED & signedAt <= rotatedAt" --> M["SAH HISTORIS: VERIFIED_HISTORICAL_ROTATED"]
    K -- "ROTATED & signedAt > rotatedAt" --> J
    K -- "REVOKED" --> J
    K -- "COMPROMISED & signedAt >= compromisedAt" --> J
    K -- "COMPROMISED & signedAt < compromisedAt" --> N["SAH PRA-KOMPROMI (Peringatan Historis)"]
```

---

## Bagian B1 — Ringkasan Desain Sistem Kriptografi Menyeluruh

### 1. Pernyataan Masalah (Problem Statement)
Pada `v0.1` dan `v0.2`, JagaMedis melindungi kerahasiaan dan integritas Rekam Medis Elektronik (RME) menggunakan enkripsi simetris terautentikasi (`HKDF-SHA256` + `AES-256-GCM` + `HMAC-SHA256`). Namun mekanisme simetris memiliki keterbatasan mendasar dalam ekosistem rumah sakit lintas faskes (Permenkes RI No. 24/2022 & UU ITE):
- **Ketidaksangkalan (*Non-Repudiation*)**: Karena kunci simetris pasien digunakan bersama antara pemilik data dan dokter yang diberi izin, HMAC simetris tidak dapat membuktikan secara asimetris *dokter mana* yang menerbitkan suatu diagnosis, resep, atau surat rujukan lintas faskes.
- **Keaslian Rujukan Lintas Faskes**: Faskes tujuan (mis. RS Rujukan Tipe A) memerlukan cara untuk memverifikasi bahwa surat rujukan benar-benar ditandatangani oleh dokter berlisensi STR/SIP tanpa harus memiliki kunci rahasia dokter penerbit.
- **Siklus Hidup & Insiden Kebocoran Kunci**: Sistem klinis harus mendukung rotasi kunci berkala tanpa membatalkan validitas RME historis (retensi 25 tahun), sekaligus mampu mencabut kunci secara seketika jika perangkat dokter dicurigai dikompromi.

### 2. Pemangku Kepentingan & Pengguna
- **Dokter DPJP (`nakes`)**: Membangkitkan, merotasi, dan mencabut kunci `Ed25519` miliknya di `/nakes/kunci-digital`; secara otomatis menandatangani RME, Addendum, dan Surat Rujukan.
- **Pasien (`pasien`)**: Memverifikasi keaslian penandatangan dokter pada detail RME (`/pasien/rekam-medis/[recordId]`).
- **Staf Admisi & Triase (`staf`)**: Memverifikasi keaslian tanda tangan dokter pengirim pada rujukan masuk (`/staf/rujukan`) sebelum menerima pasien ke antrean triase.
- **Admin Regulator (`admin`)**: Mengaudit registri kunci publik e-KYD (`/admin/verifikasi-kyd`), mencabut kunci darurat bila terjadi insiden kompromi, dan memantau alarm `SIGNATURE_INVALID` / `KEY_REVOKED` di `/admin/siem-monitor`.

### 3. Model Ancaman Spesifik Tugas 3
1. **Pemalsuan Dokumen Klinis / Rujukan (*Forgery & Impersonation*)**: Penyerang atau akun tidak berwenang memodifikasi diagnosis/ringkasan rujukan di basis data atau meniru dokter berlisensi. Mitigasi: `Ed25519` atas payload kanonikal deterministik mengikat ID dokumen, pasien, dokter, faskes, ICD-10, versi, ciphertext, IV, dan HMAC.
2. **Penyangkalan Medis (*Repudiation*)**: Dokter menyangkal pernah menerbitkan RME/rujukan tertentu. Mitigasi: Tanda tangan `Ed25519` hanya dapat dibuat dengan kunci privat spesifik dokter yang terikat ke STR/SIP pada registri e-KYD.
3. **Kebocoran Basis Data (*SQL Dump / Backup Leak*)**: Penyerang mencuri tabel `doctor_signing_keys`. Mitigasi: Kunci privat PKCS#8 tidak pernah disimpan plaintext; dibungkus dengan `HKDF-SHA256` + `AES-256-GCM` + AAD (`doctorId` + `keyId`) menggunakan KEK `SIGNING_KEY_WRAP_SECRET` yang terpisah di environment server (mencegah *cross-doctor key swap*).
4. **Penyalahgunaan Kunci Lama / Terkompromi (*Stale/Compromised Key Abuse*)**: Penyerang menandatangani dokumen mundur memakai kunci terkompromi atau kunci pasca-rotasi. Mitigasi: Evaluasi siklus hidup ketat (`evaluateSigningKeyLifecycle`) menolak tanda tangan pasca-rotasi (`REJECTED_POST_ROTATION`), kunci dicabut (`REJECTED_REVOKED`), dan tanda tangan pada/sesudah `compromisedAt` (`REJECTED_COMPROMISED`), serta memicu alarm SIEM `SIGNATURE_INVALID`.

### 4. Mekanisme Kriptografi Terpilih
- **Tanda Tangan Digital**: `Ed25519` (RFC 8032 / NIST FIPS 186-5) melalui **W3C Web Crypto API** (`lib/crypto/signature.ts`) — deterministik (bebas serangan *nonce reuse* ECDSA), kunci publik 32 byte, tanda tangan 64 byte (128 hex), keamanan setara ~128-bit.
- **Key Wrapping Kunci Privat**: `HKDF-SHA256` (RFC 5869) + `AES-256-GCM` (NIST SP 800-38D, IV 96-bit CSPRNG, tag 128-bit) + AAD terikat identitas dokter & ID kunci.
- **Canonical Serialization & Domain Separation**: Prefiks terpisah `JAGAMEDIS-RME-SIG-V1|...` dan `JAGAMEDIS-REF-SIG-V1|...` mencegah *cross-protocol signature replay*.
- **Verifikasi Fail-Closed**: Seluruh input heksadesimal dan PEM divalidasi ketat; setiap anomali mengembalikan `false` tanpa *fallback* lemah.

### 5. Siklus Hidup Lengkap & Prosedur Pemusnahan Kunci (*Key Lifecycle & Destruction*)
Mengacu pada **NIST SP 800-57 Part 1 Rev. 5** dan **OWASP Key Management Cheat Sheet**:
1. **Pembangkitan (*Generation*)**: Pasangan kunci `Ed25519` dibangkitkan melalui W3C Web Crypto CSPRNG (`generateEd25519KeyPair()`) pada `/nakes/kunci-digital` atau seeding awal.
2. **Penyimpanan Terbungkus (*Wrapped Storage*)**: Kunci privat PKCS#8 langsung dibungkus menggunakan `HKDF-SHA256` + `AES-256-GCM` (IV 96-bit acak) + AAD (`doctorId|keyId`) dengan `SIGNING_KEY_WRAP_SECRET` sebelum masuk PostgreSQL; kunci privat mentah tidak pernah dicatat di log maupun dikirim ke browser.
3. **Rotasi (*Rotation*)**: Menurunkan status kunci lama menjadi `ROTATED` (`rotated_at = now()`) dan menerbitkan versi baru `v+1` berstatus `ACTIVE` dalam satu transaksi atomik. RME sebelum `rotated_at` tetap sah (`VERIFIED_HISTORICAL_ROTATED`), sedangkan penandatanganan baru hanya memakai versi `ACTIVE`.
4. **Pencabutan & Kompromi (*Revocation & Compromise*)**: Status diubah ke `REVOKED` (non-kompromi) atau `COMPROMISED` (dengan `compromised_at` forensik) melalui `/nakes/kunci-digital` atau Admin e-KYD, langsung memancarkan SIEM `KEY_REVOKED`.
5. **Pemusnahan (*Destruction*)**:
   - **Material Kunci Privat**: Setelah status berubah menjadi `ROTATED`, `REVOKED`, atau `COMPROMISED`, kunci privat tidak lagi pernah dibuka untuk penandatanganan baru (`signing-service.ts` memfilter ketat `status = 'ACTIVE'`). Saat masa retensi/dekomisioning atau pasca-kompromi, kolom `encrypted_private_key_hex` & `private_key_iv_hex` dikosongkan/ditimpa (*crypto-shredding*) atau diputus aksesnya lewat rotasi `SIGNING_KEY_WRAP_SECRET` tanpa merusak arsip verifikasi.
   - **Retensi Kunci Publik**: Kolom `public_key_pem` dan `fingerprint_sha256` dipertahankan dengan `onDelete: Restrict` minimal 25 tahun (Permenkes RI No. 24/2022) agar pasien, auditor, dan faskes tujuan tetap dapat memverifikasi keaslian RME historis.

### 6. Asumsi Keamanan & Batasan Sistem (Security Boundaries)
- **Batas Kepercayaan Server Penandatanganan (*Server-Managed Signing Key*)**: Pada rilis `v0.3`, kunci privat dokter dibungkus KEK dan dibuka sementara di memori server Next.js saat menandatangani RME/Rujukan. Artinya, **administrator host yang menguasai sekaligus dump PostgreSQL DAN environment `SIGNING_KEY_WRAP_SECRET` secara teoretis masih dapat membongkar kunci privat**. Batasan ini dicatat secara jujur dan dimitigasi pada *roadmap* `v1.0` (`P-10`) melalui migrasi ke **hardware-backed signing (HSM/Cloud KMS atau WebAuthn/FIDO2 client-held private key)** serta *External Timestamping Authority (RFC 3161)* agar nilai `signed_at` tidak semata bergantung pada jam server lokal.
- **Sinkronisasi Waktu**: Kebijakan validitas historis (`signedAt <= rotatedAt` dan `signedAt < compromisedAt`) mengasumsikan jam server tersinkronisasi NTP dalam zona waktu UTC (`TIMESTAMPTZ`).
- **Kepatuhan Retensi**: Tabel `doctor_signing_keys` menerapkan `onDelete: Restrict` agar kunci publik lama tidak pernah terhapus selama masih direferensikan oleh RME/Rujukan historis.

---

## Bagian A3 & B4 — Tabel Skenario Pengujian Otomatis (`tests/public-key-crypto.test.ts`)

Seluruh **11 skenario uji** (6 skenario Bagian A `A3-1..A3-6` + 5 skenario Bagian B `B4-1..B4-5`) dapat dijalankan ulang kapan saja melalui `npx vitest run tests/public-key-crypto.test.ts`:

| ID | Kelompok | Jenis | Skenario Pengujian | Hasil yang Diharapkan | Status |
| :--- | :---: | :---: | :--- | :--- | :---: |
| **A3-1** | Bagian A | Positif | Pembangkitan kunci `Ed25519`, sidik jari `SHA-256`, penandatanganan RME kanonikal, & verifikasi | Signature 128-hex valid & `verifyEd25519` mengembalikan `true` | **LULUS** |
| **A3-2** | Bagian A | Negatif | Manipulasi 1 field (`MENDESAK -> RUTIN`) pada payload Surat Rujukan setelah ditandatangani | Verifikasi ditolak *Fail-Closed* (`false`) | **LULUS** |
| **A3-3** | Bagian A | Negatif | Verifikasi tanda tangan Dokter A memakai kunci publik milik Dokter B | Verifikasi ditolak *Fail-Closed* (`false`) | **LULUS** |
| **A3-4** | Bagian A | Negatif | Tanda tangan bit-flip, non-hex (`zzzz`), panjang salah, prefiks `0x`, atau PEM rusak | Seluruh input cacat ditolak (`false`) tanpa *crash* | **LULUS** |
| **A3-5** | Bagian A | Positif | Penandatanganan & verifikasi Surat Rujukan lintas faskes dengan domain separator `JAGAMEDIS-REF-SIG-V1` | Prefiks domain cocok, signature 128-hex valid, `verifyEd25519` = `true` | **LULUS** |
| **A3-6** | Bagian A | Negatif | *Cross-protocol replay*: tanda tangan domain RME diputar ulang ke payload Rujukan dengan kunci sama | Ditolak *Fail-Closed* (`false`) berkat domain separation | **LULUS** |
| **B4-1** | Bagian B | Positif & Negatif | Key Wrapping `HKDF + AES-256-GCM + AAD` (unwrapping KEK benar vs KEK salah vs AAD `doctorId` salah) | KEK+AAD cocok berhasil; KEK salah atau *cross-doctor swap* melempar galat | **LULUS** |
| **B4-2** | Bagian B | Positif | Rotasi kunci `v1 -> v2`: RME lama sebelum `rotatedAt` vs RME baru dengan `v2 ACTIVE` | Lama = `VERIFIED_HISTORICAL_ROTATED`; baru = `VERIFIED_ACTIVE` | **LULUS** |
| **B4-3** | Bagian B | Negatif | Tanda tangan mengklaim terbit sesudah `rotatedAt` kunci lama `v1` | Ditolak (`allowed: false`, `REJECTED_POST_ROTATION`) | **LULUS** |
| **B4-4** | Bagian B | Negatif & Batas | Pencabutan `REVOKED` & kompromi `COMPROMISED` (sesudah vs sebelum `compromisedAt`) | `REVOKED` & pasca-kompromi ditolak; pra-kompromi = `VERIFIED_PRE_COMPROMISE` | **LULUS** |
| **B4-5** | Bagian B | Sebelum vs Sesudah | Perbandingan manfaat fitur: rujukan tanpa tanda tangan (`v0.2`) vs ber-`Ed25519` + kontrol kompromi (`v0.3`) | Pemalsuan Dokter B & penyalahgunaan kunci kompromi ditolak otomatis *Fail-Closed* | **LULUS** |
