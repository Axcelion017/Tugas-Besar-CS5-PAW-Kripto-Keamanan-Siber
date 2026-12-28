import "server-only";
import { OPENAPI_REFS } from "./meta";

const { err400, err401, err403, err404, err405, err409, err422, err500, idParam, authSec } =
  OPENAPI_REFS;

export const OPENAPI_PATHS_CLINICAL = {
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
      responses: {
        "200": { description: "Detail rekam medis beserta signatureVerification Ed25519 (jika tertandatangani)." },
        "400": err400,
        "401": err401,
        "403": err403,
        "404": err404,
        "500": err500,
      },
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
};
