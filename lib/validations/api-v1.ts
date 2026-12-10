// Barrel ekspor terpusat seluruh skema Zod v4 untuk REST API v1 (/api/v1/*).
// Terpecah modular di lib/validations/api/ agar setiap berkas tetap ringkas (ISO/IEC 25010).

export * from "./api/common";
export * from "./api/faskes-appointments";
export * from "./api/clinical-consent";
export * from "./api/users-admin";
