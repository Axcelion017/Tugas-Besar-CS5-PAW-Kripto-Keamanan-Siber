import "server-only";
import { OPENAPI_INFO, OPENAPI_SERVERS, OPENAPI_TAGS } from "./meta";
import { OPENAPI_COMPONENTS } from "./components";
import { OPENAPI_PATHS_AUTH_FASKES } from "./paths-auth-faskes";
import { OPENAPI_PATHS_CLINICAL } from "./paths-clinical";
import { OPENAPI_PATHS_PATIENT_ADMIN } from "./paths-patient-admin";

/**
 * Spesifikasi OpenAPI 3.1.0 lengkap untuk seluruh katalog REST API v1 JagaMedis (`/api/v1/*`).
 * Disajikan secara dinamis melalui `GET /api/v1/openapi.json` (B-10) dan diselaraskan dengan `docs/api/openapi.yaml`.
 */
export function getOpenApiV1Spec() {
  return {
    openapi: "3.1.0",
    info: OPENAPI_INFO,
    servers: OPENAPI_SERVERS,
    tags: OPENAPI_TAGS,
    paths: {
      ...OPENAPI_PATHS_AUTH_FASKES,
      ...OPENAPI_PATHS_CLINICAL,
      ...OPENAPI_PATHS_PATIENT_ADMIN,
    },
    components: OPENAPI_COMPONENTS,
  };
}
