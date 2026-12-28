import "server-only";
import { OPENAPI_REFS } from "./meta";

const { err400, err401, err403, err404, err409, err422, err500, idParam, authSec } = OPENAPI_REFS;

export const OPENAPI_PATHS_PATIENT_ADMIN = {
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
      responses: {
        "200": { description: "Detail rujukan beserta signatureVerification Ed25519." },
        "400": err400,
        "401": err401,
        "403": err403,
        "404": err404,
        "500": err500,
      },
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
};
