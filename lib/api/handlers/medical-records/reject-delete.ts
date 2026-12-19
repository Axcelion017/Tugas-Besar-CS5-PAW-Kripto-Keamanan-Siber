import "server-only";
import { NextRequest } from "next/server";
import { methodNotAllowedProblem } from "@/lib/api/problem";

/**
 * DELETE /api/v1/medical-records/[id]
 * Ditolak secara tegas (405 Method Not Allowed) demi kewajiban retensi medikolegal 25 tahun.
 */
export async function handleRejectDeleteMedicalRecord(request: NextRequest) {
  return methodNotAllowedProblem(
    ["GET"],
    request.nextUrl.pathname,
    "Penghapusan rekam medis dilarang secara hukum (Permenkes RI No. 24/2022). Gunakan POST /api/v1/medical-records/{id}/addenda untuk koreksi."
  );
}
