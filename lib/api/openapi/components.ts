import "server-only";

export const OPENAPI_COMPONENTS = {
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
};
