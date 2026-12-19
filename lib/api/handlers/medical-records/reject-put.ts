import "server-only";
import { NextRequest } from "next/server";
import { methodNotAllowedProblem } from "@/lib/api/problem";

/**
 * PUT /api/v1/medical-records/[id]
 * Ditolak secara tegas (405 Method Not Allowed) demi sifat immutable medikolegal Permenkes 24/2022.
 */
export async function handleRejectPutMedicalRecord(request: NextRequest) {
  return methodNotAllowedProblem(
    ["GET"],
    request.nextUrl.pathname,
    "Rekam medis bersifat immutable (Permenkes RI No. 24/2022). Gunakan POST /api/v1/medical-records/{id}/addenda untuk mencatat revisi bertingkat."
  );
}
