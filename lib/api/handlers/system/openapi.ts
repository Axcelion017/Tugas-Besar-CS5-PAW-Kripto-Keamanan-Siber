import "server-only";
import { NextResponse } from "next/server";
import { getOpenApiV1Spec } from "@/lib/api/openapi-spec";

/**
 * GET /api/v1/openapi.json
 * Menyajikan spesifikasi OpenAPI 3.1.0 lengkap untuk seluruh endpoint REST API v1 JagaMedis.
 */
export async function handleGetOpenApiSpec() {
  return NextResponse.json(getOpenApiV1Spec(), {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=3600",
    },
  });
}
