import "server-only";

/**
 * Spesifikasi OpenAPI 3.1.0 lengkap untuk seluruh katalog REST API v1 JagaMedis (`/api/v1/*`).
 * Disajikan secara dinamis melalui `GET /api/v1/openapi.json` (B-10) dan diselaraskan dengan `docs/api/openapi.yaml`.
 */
export function getOpenApiV1Spec() {
  const err400 = { $ref: "#/components/responses/BadRequestProblem" };
  const err401 = { $ref: "#/components/responses/UnauthorizedProblem" };
  const err403 = { $ref: "#/components/responses/ForbiddenProblem" };
  const err404 = { $ref: "#/components/responses/NotFoundProblem" };
  const err405 = { $ref: "#/components/responses/MethodNotAllowedProblem" };
  const err409 = { $ref: "#/components/responses/ConflictProblem" };
  const err422 = { $ref: "#/components/responses/ValidationErrorProblem" };
  const err429 = { $ref: "#/components/responses/RateLimitedProblem" };
  const err500 = { $ref: "#/components/responses/InternalErrorProblem" };
  const idParam = [{ $ref: "#/components/parameters/ResourceIdPath" }];
  const authSec = [{ sessionCookie: [] }];

  return {
    openapi: "3.1.0",
    info: {
      title: "JagaMedis REST API v1 — Hospital Information System & Zero-Knowledge EHR",
      version: "0.3.8",
      summary:
        "Spesifikasi OpenAPI 3.1.0 lengkap untuk 36 Route Handlers REST API v1 JagaMedis (dimodularisasi 1 metode HTTP = 1 berkas di lib/api/handlers/) berstandar RFC 9457, Better Auth terpadu, 4-Role RBAC + Anti-IDOR, Kriptografi AEAD+HKDF+Web Crypto HMAC, dan Tanda Tangan Digital Ed25519.",
      license: { name: "MIT", identifier: "MIT" },
    },
    servers: [
      { url: "http://localhost:3000/api/v1", description: "Server pengembangan lokal JagaMedis API v1" },
    ],
    tags: [
      { name: "Auth", description: "Autentikasi sesi persisten PostgreSQL & cookie HTTP-Only (B-01)." },
      { name: "Faskes", description: "Direktori master fasilitas kesehatan, daftar dokter, dan Ransomware Kill-Switch." },
      { name: "Cuaca", description: "Proxy aman server-only ke layanan cuaca eksternal (Open-Meteo)." },
      { name: "Appointments", description: "Booking, jadwal ulang tervalidasi Zod, check-in, triase idempoten, & assign DPJP." },
      { name: "MedicalRecords", description: "Rekam medis terenkripsi Zero-Knowledge AEAD, addendum immutable, & lampiran citra biner (B-05)." },
      { name: "Sync", description: "PWA Background Sync antrean offline IndexedDB dengan verifikasi AEAD+HMAC (B-06)." },
      { name: "Patients", description: "Profil mandiri pasien (B-02) dan perwalian anggota keluarga (Family Proxy)." },
      { name: "Consent", description: "Kedaulatan izin akses UU PDP dan protokol darurat Break-Glass IGD (B-03)." },
      { name: "Referrals", description: "Siklus surat rujukan digital lintas faskes persisten PostgreSQL (B-04)." },
      { name: "Verifications", description: "Antrean dan keputusan e-KYC pasien & e-KYD dokter STR/SIP (B-07, B-08)." },
      { name: "AuditLogs", description: "Audit trail pribadi pasien & umpan forensik SIEM tamper-evident (B-09)." },
      { name: "TroubleTickets", description: "Tiket kendala teknis non-medis (Zero-Knowledge Observability)." },
      { name: "Meta", description: "Dokumen spesifikasi OpenAPI 3.1.0 terotomasi (B-10)." },
    ],
    paths: {
      "/auth/session": {
        get: {
          tags: ["Auth"],
          operationId: "getAuthSession",
          summary: "Periksa sesi autentikasi aktif",
          security: authSec,
          responses: { "200": { description: "Sesi aktif valid." }, "401": err401 },
        },
        post: {
          tags: ["Auth"],
          operationId: "createAuthSession",
          summary: "Login kredensial Bcrypt & terbitkan cookie sesi HTTP-Only",
          responses: {
            "200": { description: "Autentikasi berhasil." },
            "400": err400,
            "401": err401,
            "403": err403,
            "422": err422,
            "429": err429,
            "500": err500,
          },
        },
        delete: {
          tags: ["Auth"],
          operationId: "deleteAuthSession",
          summary: "Cabut sesi di PostgreSQL dan hapus cookie",
          responses: { "200": { description: "Logout berhasil." } },
        },
      },
      "/faskes": {
        get: {
          tags: ["Faskes"],
          operationId: "listFaskes",
          summary: "Ambil daftar fasilitas kesehatan dengan filter & pagination",
          responses: { "200": { description: "Daftar faskes." }, "400": err400, "500": err500 },
        },
        post: {
          tags: ["Faskes"],
          operationId: "createFaskes",
          summary: "Tambah fasilitas kesehatan baru (admin)",
          security: authSec,
          responses: {
            "201": { description: "Faskes berhasil dibuat." },
            "400": err400,
            "401": err401,
            "403": err403,
            "409": err409,
            "422": err422,
            "500": err500,
          },
        },
      },
      "/faskes/{id}": {
        parameters: idParam,
        get: {
          tags: ["Faskes"],
          operationId: "getFaskesById",
          summary: "Detail fasilitas kesehatan beserta dokter praktik",
          responses: { "200": { description: "Detail faskes." }, "400": err400, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["Faskes"],
          operationId: "updateFaskes",
          summary: "Perbarui sebagian profil faskes (admin)",
          security: authSec,
          responses: { "200": { description: "Faskes diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
        delete: {
          tags: ["Faskes"],
          operationId: "deleteFaskes",
          summary: "Hapus faskes tanpa relasi aktif (admin)",
          security: authSec,
          responses: { "204": { description: "Faskes dihapus." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "500": err500 },
        },
      },
      "/faskes/{id}/doctors": {
        parameters: idParam,
        get: {
          tags: ["Faskes"],
          operationId: "listFaskesDoctors",
          summary: "Daftar dokter praktik pada faskes tertentu dengan filter & pagination",
          responses: { "200": { description: "Daftar dokter faskes." }, "400": err400, "404": err404, "500": err500 },
        },
      },
      "/faskes/{id}/quarantine": {
        parameters: idParam,
        patch: {
          tags: ["Faskes"],
          operationId: "quarantineFaskes",
          summary: "Aktifkan/nonaktifkan Ransomware Kill-Switch faskes (admin)",
          security: authSec,
          responses: { "200": { description: "Status karantina diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/cuaca": {
        get: {
          tags: ["Cuaca"],
          operationId: "ambilCuaca",
          summary: "Prakiraan suhu terkini dari Open-Meteo (Cache-Control: no-store)",
          responses: {
            "200": { description: "Data suhu terkini." },
            "503": { $ref: "#/components/responses/ServiceUnavailableProblem" },
          },
        },
      },
      "/appointments": {
        get: {
          tags: ["Appointments"],
          operationId: "listAppointments",
          summary: "Daftar antrean kunjungan ter-scope berdasarkan peran",
          security: authSec,
          responses: { "200": { description: "Daftar antrean." }, "401": err401, "500": err500 },
        },
        post: {
          tags: ["Appointments"],
          operationId: "createAppointment",
          summary: "Buat jadwal kunjungan & auto-consent PIN 6-digit",
          security: authSec,
          responses: { "201": { description: "Antrean dibuat." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/appointments/{id}": {
        parameters: idParam,
        get: {
          tags: ["Appointments"],
          operationId: "getAppointmentById",
          summary: "Detail antrean kunjungan (Anti-BOLA)",
          security: authSec,
          responses: { "200": { description: "Detail antrean." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["Appointments"],
          operationId: "rescheduleAppointment",
          summary: "Ubah jadwal antrean dengan validasi tanggal & jam praktik Zod",
          security: authSec,
          responses: { "200": { description: "Jadwal diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
        delete: {
          tags: ["Appointments"],
          operationId: "deleteAppointment",
          summary: "Batalkan antrean yang belum selesai diperiksa",
          security: authSec,
          responses: { "204": { description: "Antrean dihapus." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "500": err500 },
        },
      },
      "/appointments/{id}/check-in": {
        parameters: idParam,
        post: {
          tags: ["Appointments"],
          operationId: "checkInAppointment",
          summary: "Check-in kedatangan pasien ke loket triase (staf/admin)",
          security: authSec,
          responses: { "200": { description: "Check-in berhasil." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "500": err500 },
        },
      },
      "/appointments/{id}/triage": {
        parameters: idParam,
        put: {
          tags: ["Appointments"],
          operationId: "upsertAppointmentTriage",
          summary: "Simpan/perbarui pengkajian triase tanda vital secara idempoten",
          security: authSec,
          responses: { "200": { description: "Triase disimpan." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
      },
      "/appointments/{id}/assign-dpjp": {
        parameters: idParam,
        post: {
          tags: ["Appointments"],
          operationId: "assignAppointmentDpjp",
          summary: "Tugaskan dokter DPJP setelah verifikasi PIN 6-digit pasien",
          security: authSec,
          responses: { "200": { description: "DPJP ditugaskan." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
      },
      "/medical-records": {
        get: {
          tags: ["MedicalRecords"],
          operationId: "listMedicalRecords",
          summary: "Daftar rekam medis terenkripsi sesuai hak akses RBAC",
          security: authSec,
          responses: { "200": { description: "Daftar rekam medis." }, "401": err401, "403": err403, "500": err500 },
        },
        post: {
          tags: ["MedicalRecords"],
          operationId: "createMedicalRecord",
          summary: "Simpan rekam medis terenkripsi HKDF+AEAD+HMAC (nakes)",
          security: authSec,
          responses: { "201": { description: "Rekam medis tersimpan." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/medical-records/{id}": {
        parameters: idParam,
        get: {
          tags: ["MedicalRecords"],
          operationId: "getMedicalRecordById",
          summary: "Detail rekam medis terenkripsi beserta status verifikasi tanda tangan Ed25519 (Anti-BOLA)",
          security: authSec,
          responses: { "200": { description: "Detail rekam medis beserta signatureVerification Ed25519 (jika tertandatangani)." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        put: {
          tags: ["MedicalRecords"],
          operationId: "rejectPutMedicalRecord",
          summary: "Ditolak 405 — Rekam medis bersifat immutable (Permenkes 24/2022)",
          responses: { "405": err405 },
        },
        delete: {
          tags: ["MedicalRecords"],
          operationId: "rejectDeleteMedicalRecord",
          summary: "Ditolak 405 — Penghapusan RME dilarang (Permenkes 24/2022)",
          responses: { "405": err405 },
        },
      },
      "/medical-records/{id}/addenda": {
        parameters: idParam,
        post: {
          tags: ["MedicalRecords"],
          operationId: "createMedicalRecordAddendum",
          summary: "Buat addendum revisi bertingkat (version + 1) terenkripsi AEAD+HMAC",
          security: authSec,
          responses: { "201": { description: "Addendum dibuat." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/medical-records/{id}/attachments": {
        parameters: idParam,
        get: {
          tags: ["MedicalRecords"],
          operationId: "listMedicalRecordAttachments",
          summary: "Daftar lampiran citra medis terenkripsi pada RME terkait",
          security: authSec,
          responses: { "200": { description: "Daftar lampiran." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        post: {
          tags: ["MedicalRecords"],
          operationId: "uploadMedicalRecordAttachment",
          summary: "Unggah citra medis biner terenkripsi HKDF+AES-256-GCM+HMAC",
          security: authSec,
          responses: { "201": { description: "Lampiran tersimpan." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/attachments/{id}": {
        parameters: idParam,
        get: {
          tags: ["MedicalRecords"],
          operationId: "getAttachmentById",
          summary: "Unduh satu lampiran citra medis terenkripsi (Anti-BOLA)",
          security: authSec,
          responses: { "200": { description: "Detail lampiran." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
      },
      "/sync/outbox": {
        post: {
          tags: ["Sync"],
          operationId: "syncOfflineOutbox",
          summary: "Sinkronisasi batch antrean luring IndexedDB dengan verifikasi AEAD+HMAC",
          security: authSec,
          responses: { "201": { description: "Batch tersinkronisasi." }, "400": err400, "401": err401, "403": err403, "422": err422, "500": err500 },
        },
      },
      "/patients/me": {
        get: {
          tags: ["Patients"],
          operationId: "getMyPatientProfile",
          summary: "Ambil profil mandiri pasien terautentikasi",
          security: authSec,
          responses: { "200": { description: "Profil pasien." }, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["Patients"],
          operationId: "updateMyPatientProfile",
          summary: "Perbarui golongan darah, alergi, dan kontak darurat pasien",
          security: authSec,
          responses: { "200": { description: "Profil diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/patients/me/family-members": {
        get: {
          tags: ["Patients"],
          operationId: "listMyFamilyMembers",
          summary: "Daftar tanggungan keluarga (Family Proxy)",
          security: authSec,
          responses: { "200": { description: "Daftar keluarga." }, "401": err401, "403": err403, "500": err500 },
        },
        post: {
          tags: ["Patients"],
          operationId: "createMyFamilyMember",
          summary: "Tambah anggota keluarga tanggungan",
          security: authSec,
          responses: { "201": { description: "Anggota keluarga dibuat." }, "400": err400, "401": err401, "403": err403, "422": err422, "500": err500 },
        },
      },
      "/patients/me/family-members/{id}": {
        parameters: idParam,
        patch: {
          tags: ["Patients"],
          operationId: "updateMyFamilyMember",
          summary: "Perbarui data anggota keluarga (Anti-BOLA)",
          security: authSec,
          responses: { "200": { description: "Diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
        delete: {
          tags: ["Patients"],
          operationId: "deleteMyFamilyMember",
          summary: "Hapus data anggota keluarga (Anti-BOLA)",
          security: authSec,
          responses: { "204": { description: "Dihapus." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
      },
      "/access-grants": {
        get: {
          tags: ["Consent"],
          operationId: "listAccessGrants",
          summary: "Daftar izin akses RME UU PDP",
          security: authSec,
          responses: { "200": { description: "Daftar izin akses." }, "401": err401, "403": err403, "500": err500 },
        },
        post: {
          tags: ["Consent"],
          operationId: "createAccessGrant",
          summary: "Terbitkan izin akses RME baru (pasien)",
          security: authSec,
          responses: { "201": { description: "Izin dibuat." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/access-grants/{id}/revoke": {
        parameters: idParam,
        post: {
          tags: ["Consent"],
          operationId: "revokeAccessGrant",
          summary: "Cabut izin akses RME seketika (1-Click Revoke)",
          security: authSec,
          responses: { "200": { description: "Izin dicabut." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
      },
      "/break-glass": {
        post: {
          tags: ["Consent"],
          operationId: "triggerBreakGlassAccess",
          summary: "Aktifkan protokol darurat IGD Break-Glass + alarm SIEM CRITICAL (nakes)",
          security: authSec,
          responses: { "201": { description: "Akses darurat 12 jam aktif." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/referrals": {
        get: {
          tags: ["Referrals"],
          operationId: "listReferrals",
          summary: "Daftar surat rujukan lintas faskes (PostgreSQL)",
          security: authSec,
          responses: { "200": { description: "Daftar rujukan." }, "400": err400, "401": err401, "500": err500 },
        },
        post: {
          tags: ["Referrals"],
          operationId: "createReferral",
          summary: "Terbitkan surat rujukan digital + auto-consent faskes tujuan",
          security: authSec,
          responses: { "201": { description: "Rujukan dibuat." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
      },
      "/referrals/{id}": {
        parameters: idParam,
        get: {
          tags: ["Referrals"],
          operationId: "getReferralById",
          summary: "Detail surat rujukan lintas faskes beserta verifikasi tanda tangan Ed25519 (Anti-BOLA)",
          security: authSec,
          responses: { "200": { description: "Detail rujukan beserta signatureVerification Ed25519." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["Referrals"],
          operationId: "updateReferralStatus",
          summary: "Perbarui status rujukan (ACCEPTED/COMPLETED/CANCELLED)",
          security: authSec,
          responses: { "200": { description: "Status rujukan diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
      },
      "/verifications/kyc": {
        get: {
          tags: ["Verifications"],
          operationId: "listKycVerifications",
          summary: "Antrean verifikasi e-KYC pasien (admin)",
          security: authSec,
          responses: { "200": { description: "Antrean e-KYC." }, "400": err400, "401": err401, "403": err403, "500": err500 },
        },
      },
      "/verifications/kyc/{id}": {
        parameters: idParam,
        patch: {
          tags: ["Verifications"],
          operationId: "decideKycVerification",
          summary: "Setujui/tolak pengajuan e-KYC pasien secara atomik (admin)",
          security: authSec,
          responses: { "200": { description: "Keputusan e-KYC disimpan." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
      },
      "/verifications/kyd": {
        get: {
          tags: ["Verifications"],
          operationId: "listKydVerifications",
          summary: "Antrean verifikasi lisensi dokter STR/SIP e-KYD (admin)",
          security: authSec,
          responses: { "200": { description: "Antrean e-KYD." }, "400": err400, "401": err401, "403": err403, "500": err500 },
        },
      },
      "/verifications/kyd/{id}": {
        parameters: idParam,
        patch: {
          tags: ["Verifications"],
          operationId: "decideKydVerification",
          summary: "Setujui/tolak pengajuan e-KYD dokter secara atomik (admin)",
          security: authSec,
          responses: { "200": { description: "Keputusan e-KYD disimpan." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "422": err422, "500": err500 },
        },
      },
      "/audit-logs": {
        get: {
          tags: ["AuditLogs"],
          operationId: "listAuditLogs",
          summary: "Audit trail pribadi pasien & umpan SIEM global tamper-evident SHA-256",
          security: authSec,
          responses: { "200": { description: "Daftar log audit + integrityDigestSha256." }, "400": err400, "401": err401, "403": err403, "500": err500 },
        },
      },
      "/trouble-tickets": {
        get: {
          tags: ["TroubleTickets"],
          operationId: "listTroubleTickets",
          summary: "Daftar tiket kendala teknis",
          security: authSec,
          responses: { "200": { description: "Daftar tiket." }, "401": err401, "500": err500 },
        },
        post: {
          tags: ["TroubleTickets"],
          operationId: "createTroubleTicket",
          summary: "Buat tiket kendala baru",
          security: authSec,
          responses: { "201": { description: "Tiket dibuat." }, "400": err400, "401": err401, "422": err422, "500": err500 },
        },
      },
      "/trouble-tickets/{id}": {
        parameters: idParam,
        get: {
          tags: ["TroubleTickets"],
          operationId: "getTroubleTicketById",
          summary: "Detail tiket kendala",
          security: authSec,
          responses: { "200": { description: "Detail tiket." }, "400": err400, "401": err401, "403": err403, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["TroubleTickets"],
          operationId: "updateTroubleTicketStatus",
          summary: "Perbarui status tiket kendala (admin)",
          security: authSec,
          responses: { "200": { description: "Status tiket diperbarui." }, "400": err400, "401": err401, "403": err403, "404": err404, "422": err422, "500": err500 },
        },
        delete: {
          tags: ["TroubleTickets"],
          operationId: "deleteTroubleTicket",
          summary: "Hapus tiket berstatus OPEN",
          security: authSec,
          responses: { "204": { description: "Tiket dihapus." }, "400": err400, "401": err401, "403": err403, "404": err404, "409": err409, "500": err500 },
        },
      },
      "/items": {
        get: {
          tags: ["Faskes"],
          operationId: "searchPublicCatalogItems",
          summary: "Pencarian katalog faskes publik tervalidasi Zod (?q= maksimal 50 karakter)",
          responses: {
            "200": { description: "Daftar item katalog faskes aktif." },
            "422": err422,
          },
        },
      },
      "/items/{id}": {
        parameters: idParam,
        get: {
          tags: ["Faskes"],
          operationId: "getOwnedItemById",
          summary: "Ambil detail item faskes sesuai cakupan kepemilikan (Better Auth DAL)",
          security: authSec,
          responses: { "200": { description: "Detail item faskes." }, "400": err400, "401": err401, "404": err404, "500": err500 },
        },
        patch: {
          tags: ["Faskes"],
          operationId: "patchOwnedItemById",
          summary: "Perbarui item faskes dalam cakupan kepemilikan",
          security: authSec,
          responses: { "200": { description: "Item diperbarui." }, "400": err400, "401": err401, "404": err404, "422": err422, "500": err500 },
        },
        delete: {
          tags: ["Faskes"],
          operationId: "deleteOwnedItemById",
          summary: "Hapus item faskes dalam cakupan kepemilikan (404 untuk item milik pengguna lain)",
          security: authSec,
          responses: { "204": { description: "Item dihapus." }, "400": err400, "401": err401, "404": err404, "409": err409, "500": err500 },
        },
      },
      "/pengguna": {
        get: {
          tags: ["Auth"],
          operationId: "listPenggunaMinimal",
          summary: "Daftar pengguna DTO minimal { id, name, email, role } (khusus admin)",
          security: authSec,
          responses: { "200": { description: "Daftar pengguna DTO minimal." }, "401": err401, "403": err403 },
        },
      },
      "/openapi.json": {
        get: {
          tags: ["Meta"],
          operationId: "getOpenApiSpec",
          summary: "Dokumen spesifikasi OpenAPI 3.1.0 JagaMedis REST API v1",
          responses: { "200": { description: "Dokumen OpenAPI 3.1.0 JSON." } },
        },
      },
    },
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "better-auth.session_token",
          description:
            "Cookie sesi HTTP-Only bertanda tangan HMAC (TTL 4 jam) yang diterbitkan oleh Better Auth (/api/auth/* & POST /api/v1/auth/session) dan diverifikasi terhadap tabel PostgreSQL sessions.",
        },
      },
      parameters: {
        ResourceIdPath: {
          name: "id",
          in: "path",
          required: true,
          description: "Pengenal unik resource (3-36 karakter alfanumerik, '-', atau '_').",
          schema: {
            type: "string",
            minLength: 3,
            maxLength: 36,
            pattern: "^[A-Za-z0-9_-]{3,36}$",
          },
        },
      },
      schemas: {
        ProblemFieldError: {
          type: "object",
          required: ["field", "message"],
          properties: {
            field: { type: "string" },
            message: { type: "string" },
            code: { type: "string" },
          },
        },
        ProblemDetails: {
          type: "object",
          required: ["type", "title", "status", "detail", "instance"],
          properties: {
            type: { type: "string", format: "uri" },
            title: { type: "string" },
            status: { type: "integer", minimum: 400, maximum: 599 },
            detail: { type: "string" },
            instance: { type: "string" },
            errors: {
              type: "array",
              items: { $ref: "#/components/schemas/ProblemFieldError" },
            },
          },
        },
      },
      responses: {
        BadRequestProblem: {
          description: "Permintaan tidak sah (JSON rusak / query / path ID tidak valid).",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        UnauthorizedProblem: {
          description: "Sesi tidak ditemukan, tidak sah, atau telah kedaluwarsa.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        ForbiddenProblem: {
          description: "Pelanggaran RBAC, BOLA/IDOR, PIN salah, atau faskes berstatus QUARANTINED.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        NotFoundProblem: {
          description: "Resource tidak ditemukan.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        MethodNotAllowedProblem: {
          description: "Metode HTTP tidak diizinkan pada resource immutable.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        ConflictProblem: {
          description: "Konflik integritas relasional (P2002/P2003) atau transisi status ilegal.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        ValidationErrorProblem: {
          description: "Data gagal validasi skema Zod v4 atau verifikasi kriptografi AEAD/HMAC.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        RateLimitedProblem: {
          description: "Terlalu banyak percobaan (429 Too Many Requests + header Retry-After).",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        ServiceUnavailableProblem: {
          description: "Layanan eksternal tidak tersedia sementara.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
        InternalErrorProblem: {
          description: "Kesalahan internal server atau basis data.",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
        },
      },
    },
  };
}
