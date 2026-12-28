import "server-only";
import { OPENAPI_REFS } from "./meta";

const { err400, err401, err403, err404, err409, err422, err429, err500, err503, idParam, authSec } =
  OPENAPI_REFS;

export const OPENAPI_PATHS_AUTH_FASKES = {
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
      responses: {
        "200": { description: "Faskes diperbarui." },
        "400": err400,
        "401": err401,
        "403": err403,
        "404": err404,
        "422": err422,
        "500": err500,
      },
    },
    delete: {
      tags: ["Faskes"],
      operationId: "deleteFaskes",
      summary: "Hapus faskes tanpa relasi aktif (admin)",
      security: authSec,
      responses: {
        "204": { description: "Faskes dihapus." },
        "400": err400,
        "401": err401,
        "403": err403,
        "404": err404,
        "409": err409,
        "500": err500,
      },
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
      responses: {
        "200": { description: "Status karantina diperbarui." },
        "400": err400,
        "401": err401,
        "403": err403,
        "404": err404,
        "422": err422,
        "500": err500,
      },
    },
  },
  "/cuaca": {
    get: {
      tags: ["Cuaca"],
      operationId: "ambilCuaca",
      summary: "Prakiraan suhu terkini dari Open-Meteo (Cache-Control: no-store)",
      responses: {
        "200": { description: "Data suhu terkini." },
        "503": err503,
      },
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
};
