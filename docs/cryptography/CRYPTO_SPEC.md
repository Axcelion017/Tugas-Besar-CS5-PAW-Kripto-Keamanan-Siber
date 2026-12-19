# Spesifikasi Komponen Kriptografi — JagaMedis (`v0.3.8`)

Dokumen ini mendefinisikan spesifikasi teknis komponen kriptografi pada sistem **JagaMedis** (sebelumnya Resilio-Health) sesuai standar internasional (**NIST SP 800-38D, SP 800-57, SP 800-107, FIPS 186-5, RFC 5869, RFC 2104, RFC 8032, CWE-208**) dan regulasi nasional (**Permenkes RI No. 24/2022 & UU PDP No. 27/2022**), mencakup fondasi AEAD Tugas 1–2 serta tanda tangan digital asimetris `Ed25519` & manajemen siklus hidup kunci Tugas 3 ([`docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`](./Tugas3/RANCANGAN_TUGAS3_KRIPTO.md)).

---

## 1. Algoritma Terpilih & Standar Acuan

1. **Strict Hexadecimal Input Validation (`lib/crypto/hex.ts` — Fail-Closed)**:
   - **Modul Implementasi**: `lib/crypto/hex.ts` (`isValidHex`, `assertValidHex`, `hexToBuf`, `bufToHex`) dengan barrel terpusat `lib/crypto/index.ts`.
   - **Tujuan Keamanan**: Mencegah koersi diam-diam `parseInt(..., 16) -> NaN -> 0x00` pada kunci, IV, salt, ciphertext, atau digest. Setiap input wajib cocok dengan `^[0-9a-fA-F]+$`, berpanjang genap, tanpa whitespace/prefiks `0x`, dan memenuhi panjang byte eksak (32 byte untuk kunci/digest, 12 byte untuk IV, minimal 16 byte untuk ciphertext GCM).

2. **HKDF-SHA256 Konsisten Tanpa Fallback Legacy (Key Separation — RFC 5869 & NIST SP 800-57)**:
   - **Modul Implementasi**: `lib/crypto/hkdf.ts` (`deriveSubKeysHKDF`, `extractable: false`) dipanggil secara seragam di `features/medical-records/crypto-service.ts` (baik untuk SOAP maupun citra medis biner) dan opsional via `hkdfContextId` di `lib/crypto/aes.ts`.
   - **Tujuan Keamanan**: Menurunkan dua sub-kunci independen (`encKeyHex` khusus `AES-256-GCM` dan `macKeyHex` khusus `HMAC-SHA256`) dari satu Master Key 256-bit pasien. Cabang fallback `legacy-aes` (penggunaan ulang master key mentah) telah **dihapus permanen** sehingga pemisahan kunci berlaku 100% konsisten.

3. **AES-256-GCM + AAD Context Binding (AEAD — NIST SP 800-38D)**:
   - **Modul Implementasi**: `lib/crypto/aes.ts` (`encryptAES`, `decryptAES`, `encryptBinaryAttachment`, `decryptBinaryAttachment`) & `features/medical-records/crypto-service.ts`.
   - **Tujuan Keamanan**: Kerahasiaan (*Confidentiality*) & keaslian konteks rekam medis klinis (SOAP, resep, surat sakit/rujukan, citra medis).
   - **Panjang Kunci Simetris**: 256-bit (32 bytes / 64 karakter hex strict — diturunkan via HKDF).
   - **Initialization Vector (IV)**: 96-bit (12 bytes / 24 karakter hex strict) acak unik per enkripsi via CSPRNG `globalThis.crypto.getRandomValues()` (*No IV Reuse*).
   - **Additional Authenticated Data (AAD)**:
     - Rekam Medis SOAP: `PATIENT:{patientId}|RECORD:{recordId}|V:{version}` (`buildRecordAad`).
     - Citra Medis Biner: `PATIENT:{patientId}|RECORD:{recordId}|IMG:{imageId}` (`buildAttachmentAad`).
   - **Tag Autentikasi Bawaan**: 128-bit (16 byte) Galois/Counter Mode tag.

4. **HMAC-SHA256 *Constant-Time* via W3C Web Crypto API (RFC 2104 / NIST SP 800-107 / Anti-CWE-208)**:
   - **Modul Implementasi**: `lib/crypto/hmac.ts` (`generateHMAC`, `generateHMACBytes`, `verifyHMAC`, `verifyHMACBytes`).
   - **Tujuan Keamanan**: Integritas data (*Integrity*) dan otentisitas (*Authenticity*) atas *ciphertext* dengan konstruksi *Encrypt-then-MAC*.
   - **Verifikasi Waktu Konstan**: Baik `verifyHMAC()` (string hex) maupun `verifyHMACBytes()` (biner `ArrayBuffer`/`Uint8Array` untuk citra medis) menggunakan `globalThis.crypto.subtle.verify("HMAC", ...)` alih-alih perbandingan string `===`, serta menolak digest/kunci tidak valid secara *Fail-Closed* (`false`).
   - **Panjang Digest**: 256-bit (32 bytes / 64 karakter hex strict).

5. **Tanda Tangan Digital Asimetris `Ed25519` & Key Wrapping (`lib/crypto/signature.ts`, `features/keys/` — RFC 8032 / NIST FIPS 186-5)**:
   - **Tujuan Keamanan**: *Non-Repudiation* dan verifikasi keaslian penandatangan dokter atas RME, Addendum, dan Surat Rujukan lintas faskes (Tugas 3 `v0.3`).
   - **Ukuran Parameter**: Kunci publik 32 byte (SPKI PEM + `SHA-256` fingerprint 64 hex), kunci privat 32 byte (PKCS#8 PEM dibungkus `HKDF-SHA256` + `AES-256-GCM` + 96-bit IV + AAD `KEYWRAP|DOCTOR:{doctorId}|KEY:{keyId}|ALG:ED25519` memakai `SIGNING_KEY_WRAP_SECRET`), tanda tangan deterministik 64 byte (128 hex).
   - **Siklus Hidup Kunci (`features/keys/key-policy.ts`)**: `ACTIVE`, `ROTATED` (dokumen historis `signedAt <= rotatedAt` tetap valid; pasca-rotasi ditolak), `REVOKED` (Fail-Closed), dan `COMPROMISED` (menolak tanda tangan `>= compromisedAt`, mempertahankan audit pra-kompromi).

---

## 2. Struktur Data Masukan & Keluaran

### 2.1 Masukan Plaintext (Format Klinis SOAP JSON)
```json
{
  "subjective": "Pasien mengeluh pusing dan tengkuk berat sejak 3 hari lalu...",
  "vitalSigns": {
    "systolic": 145,
    "diastolic": 92,
    "heartRate": 82,
    "temperature": 36.6,
    "spo2": 98
  },
  "assessment": {
    "icd10": "I10",
    "desc": "Hipertensi Esensial (Primer)"
  },
  "plan": {
    "resep": [
      "Amlodipine 10mg tab No. XXX, S 1 dd 1 tab pagi",
      "Kandesartan 8mg tab No. XXX, S 1 dd 1 tab malam"
    ],
    "tindakan": "Kontrol tensi berkala dalam 2 minggu, diet rendah garam."
  },
  "meta": {
    "dokterStr": "31.1.1.100.2.22.123456",
    "faskesNama": "RSUP Dr. Sardjito",
    "timestamp": "2026-10-15T09:30:00.000Z"
  }
}
```

### 2.2 Kunci Kriptografi & Parameter
- **Master Key Simetris**: 256-bit Hex String unik per pasien (64 karakter `[0-9a-fA-F]`; data sintetis pada seed).
- **IV / Nonce**: 96-bit (12 bytes = 24 karakter `[0-9a-fA-F]`) CSPRNG unik per enkripsi.
- **Tag GCM**: 128-bit (16 bytes) tertanam pada akhir ciphertext.
- **HMAC Digest**: 256-bit (32 bytes = 64 karakter `[0-9a-fA-F]`).

### 2.3 Keluaran Terenkripsi (`EncryptedRecordEnvelope`)
```typescript
interface EncryptedRecordEnvelope {
  encryptedPayload: string; // Ciphertext hex string hasil AES-256-GCM (min. 16 byte tag)
  ivHex: string;            // 24 karakter hex IV acak (96-bit CSPRNG)
  hmacDigest: string;       // 64 karakter hex digest HMAC-SHA256 (macKey HKDF)
  aad: string;              // Konteks terikat: PATIENT:{id}|RECORD:{id}|V:{v}
}
```

---

## 3. Diagram Alir Komponen Kriptografi (Encrypt-then-MAC + HKDF + AAD)

```text
[Master Key 256-bit Pasien] ──▶ [Strict Hex Check] ──▶ [HKDF-SHA256 (RFC 5869)]
                                                           ├──▶ encKey (AES-256-GCM)
                                                           └──▶ macKey (HMAC-SHA256)

[Plaintext JSON SOAP / Biner] ┐
[AAD: PATIENT|RECORD|V/IMG]  ─┼──▶ [AES-256-GCM Encrypt] ──▶ [Ciphertext + 128-bit Tag]
[CSPRNG 96-bit IV] ───────────┘              │                          │
                                             │                          ▼
                                             │     [macKey] ──▶ [Web Crypto HMAC-SHA256] ──▶ [hmacDigest (64-hex)]
                                             ▼                                                         │
                                   [Paket Rekam Medis Aman] ◀──────────────────────────────────────────┘
                                    { encryptedPayload, ivHex, hmacDigest }
```

### Prinsip Keamanan Fail-Closed Murni (`features/medical-records/crypto-service.ts`)
1. Validasi strict heksadesimal dijalankan lebih dulu atas `masterKeyHex`, `ivHex`, `encryptedPayload`, dan `hmacDigest`.
2. Sebelum dekripsi dijalankan oleh `decryptMedicalRecordPayload` maupun `decryptMedicalAttachment`, `verifyHMAC()` / `verifyHMACBytes()` memanggil `crypto.subtle.verify("HMAC", ...)` menggunakan `macKey` hasil derivasi HKDF.
3. Jika ada kesalahan heksadesimal, modifikasi 1 bit, kunci salah, penggunaan kunci mentah tanpa HKDF, atau manipulasi AAD:
   - Operasi langsung dibatalkan (**0 data fallback / 0 cabang `legacy-aes`**).
   - UI memunculkan peringatan *Integrity Breach / Tamper Detected* dan mencatat peristiwa `HMAC_MISMATCH` ber-severity **`CRITICAL`** ke `security_audit_logs` (SIEM).
4. Saat sinkronisasi luring (`POST /api/v1/sync/outbox` & alias `POST /api/sync/outbox`), server juga memvalidasi format hex ketat, IV 24-hex non-statis, dan HMAC 64-hex sebelum menulis ke PostgreSQL.

---

## 4. Kasus Uji Kriptografi Otomatis (`tests/crypto.test.ts` — 11 Skenario)

Pengujian unit kriptografi dijalankan murni menggunakan runtime native W3C Web Crypto API melalui `npx vitest run tests/crypto.test.ts` (**11/11 skenario lulus**; ditambah `tests/phase1-security-crypto.test.ts` untuk integrasi PostgreSQL):

| ID Uji | Kasus Uji | Kategori | Ekspektasi |
| :--- | :--- | :--- | :--- |
| **UJI-01** | Enkripsi & dekripsi AES-256-GCM dengan kunci sah | Positif | Plaintext hasil dekripsi identik 100% dengan masukan awal |
| **UJI-02** | Validasi integritas HMAC-SHA256 *constant-time* data utuh | Positif | `verifyHMAC()` mengembalikan `true` |
| **UJI-03** | Deteksi pemalsuan data (manipulasi 1 karakter/bit ciphertext) | Negatif | `verifyHMAC()` mengembalikan `false` (*Tamper Detected*) |
| **UJI-04** | Dekripsi dengan IV korup / salah | Batas | Sistem menolak dekripsi secara aman (*Fail-Closed*) |
| **UJI-05** | Dekripsi dengan kunci salah | Negatif | Sistem menolak dekripsi secara aman (*Fail-Closed*) |
| **UJI-06** | Pengikatan konteks AAD (*Record Swapping Defense*) | Negatif | Dekripsi dengan AAD pasien/versi berbeda wajib gagal |
| **UJI-07** | Pemisahan sub-kunci HKDF-SHA256 (RFC 5869) | Positif | `encKeyHex !== macKeyHex` & deterministik per konteks pasien |
| **UJI-08** | Enkripsi/dekripsi citra biner AES-GCM + HKDF + Web Crypto HMAC | Positif/Negatif | Biner Rontgen/USG utuh kembali & menolak tamper 1 byte |
| **UJI-09** | Validasi input heksadesimal ketat (*Fail-Closed*) | Negatif/Batas | Menolak non-hex (`zzzz`), prefiks `0x`, whitespace, panjang ganjil, dan panjang byte salah pada AES/HMAC/HKDF |
| **UJI-10** | Verifikasi HMAC memanggil `crypto.subtle.verify("HMAC", ...)` | Keamanan | Terbukti via spy menggunakan primitif Web Crypto constant-time (bukan `===`) |
| **UJI-11** | Pemisahan kunci konsisten tanpa fallback `legacy-aes` | Negatif/Keamanan | Ciphertext/HMAC yang dienkripsi memakai master key mentah ditolak `decryptMedicalRecordPayload()` |

---

## 5. Enkripsi Citra Medis Biner (`encryptMedicalAttachment` + `/api/v1/medical-records/[id]/attachments`)

1. File gambar klinis (Foto Rontgen, USG, Lab, EKG) dikonversi ke biner `ArrayBuffer`/`Uint8Array`.
2. `encryptMedicalAttachment()` menurunkan sub-kunci terpisah via `deriveSubKeysHKDF` (`encKey` AES-GCM & `macKey` HMAC-SHA256) dan membangun AAD citra (`PATIENT:{patientId}|RECORD:{recordId}|IMG:{imageId}`).
3. File biner dienkripsi dengan `AES-256-GCM` + 96-bit CSPRNG IV dan ditandatangani via `generateHMACBytes` (`crypto.subtle.sign`).
4. Saat *offline*, berkas terenkripsi disimpan pada `offline_media_blobs` di **IndexedDB (`resilio_offline_db`)**; saat *online*, diunggah/diunduh melalui `GET/POST /api/v1/medical-records/[id]/attachments` & `GET /api/v1/attachments/[id]` (beserta alias kompatibilitas `/api/attachments`) dengan proteksi Anti-BOLA `403`.
