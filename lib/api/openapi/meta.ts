import "server-only";

export const OPENAPI_REFS = {
  err400: { $ref: "#/components/responses/BadRequestProblem" },
  err401: { $ref: "#/components/responses/UnauthorizedProblem" },
  err403: { $ref: "#/components/responses/ForbiddenProblem" },
  err404: { $ref: "#/components/responses/NotFoundProblem" },
  err405: { $ref: "#/components/responses/MethodNotAllowedProblem" },
  err409: { $ref: "#/components/responses/ConflictProblem" },
  err422: { $ref: "#/components/responses/ValidationErrorProblem" },
  err429: { $ref: "#/components/responses/RateLimitedProblem" },
  err500: { $ref: "#/components/responses/InternalErrorProblem" },
  err503: { $ref: "#/components/responses/ServiceUnavailableProblem" },
  idParam: [{ $ref: "#/components/parameters/ResourceIdPath" }],
  authSec: [{ sessionCookie: [] }],
} as const;

export const OPENAPI_INFO = {
  title: "JagaMedis REST API v1 — Hospital Information System & Zero-Knowledge EHR",
  version: "0.3.8",
  summary:
    "Spesifikasi OpenAPI 3.1.0 lengkap untuk 36 Route Handlers REST API v1 JagaMedis (dimodularisasi 1 metode HTTP = 1 berkas di lib/api/handlers/) berstandar RFC 9457, Better Auth terpadu, 4-Role RBAC + Anti-IDOR, Kriptografi AEAD+HKDF+Web Crypto HMAC, dan Tanda Tangan Digital Ed25519.",
  license: { name: "MIT", identifier: "MIT" },
};

export const OPENAPI_SERVERS = [
  { url: "http://localhost:3000/api/v1", description: "Server pengembangan lokal JagaMedis API v1" },
];

export const OPENAPI_TAGS = [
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
];
