import "server-only";
import { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { OutboxSyncApiSchema } from "@/lib/validations/api-v1";
import { processOutboxSyncBatch } from "@/lib/api/services/outbox-sync-service";

/**
 * POST /api/v1/sync/outbox
 * Endpoint kanonikal REST API v1 (RFC 9457) untuk PWA Background Sync IndexedDB -> PostgreSQL
 * dengan verifikasi kriptografi HKDF + AES-256-GCM + AAD + Web Crypto HMAC-SHA256 & Kill-Switch.
 */
export async function handleSyncOutbox(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["nakes", "staf", "admin"], `POST ${instance}`);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, OutboxSyncApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const outcome = await processOutboxSyncBatch(parsed.data.items, {
      session: auth.session,
      role: auth.role,
      resourcePrefix: instance,
    });

    if (!outcome.ok) {
      return problemResponse({
        slug: "forbidden",
        title: "Facility Quarantined (Kill-Switch Active)",
        status: 403,
        detail: outcome.message,
        instance,
      });
    }

    if (outcome.syncedCount === 0) {
      return problemResponse({
        slug: "validation-error",
        title: "Unprocessable Entity",
        status: 422,
        detail:
          outcome.results[0]?.reason ||
          "Seluruh berkas outbox gagal diverifikasi integritas kriptografi HMAC/AEAD.",
        instance,
        errors: outcome.results.map((r) => ({
          field: r.recordId,
          message: r.reason || "Ditolak oleh verifikasi integritas.",
          code: "integrity_rejected",
        })),
      });
    }

    return jsonOk(
      {
        syncedCount: outcome.syncedCount,
        rejectedCount: outcome.rejectedCount,
        results: outcome.results,
      },
      201
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Sinkronisasi Outbox");
  }
}
