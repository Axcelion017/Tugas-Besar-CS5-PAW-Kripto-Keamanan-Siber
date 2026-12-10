import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/features/auth/guard";
import { OutboxSyncApiSchema } from "@/lib/validations/api-v1";
import { processOutboxSyncBatch } from "@/lib/api/services/outbox-sync-service";

/**
 * Alias kompatibilitas `POST /api/sync/outbox` (mendelegasikan ke `outbox-sync-service.ts`).
 * Endpoint kanonikal RFC 9457 tersedia di `POST /api/v1/sync/outbox`.
 */
export async function POST(request: NextRequest) {
  const auth = await requireSession(["nakes", "staf", "admin"], "api:sync:outbox");
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Body JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = OutboxSyncApiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message || "Payload sinkronisasi outbox tidak valid.",
      },
      { status: 400 }
    );
  }

  const outcome = await processOutboxSyncBatch(parsed.data.items, {
    session: auth.session,
    role: auth.role,
    resourcePrefix: "/api/sync/outbox",
  });

  if (!outcome.ok) {
    return NextResponse.json(
      { success: false, message: outcome.message },
      { status: outcome.status }
    );
  }

  return NextResponse.json(
    {
      success: outcome.syncedCount > 0,
      syncedCount: outcome.syncedCount,
      rejectedCount: outcome.rejectedCount,
      results: outcome.results,
    },
    { status: outcome.syncedCount > 0 ? 201 : 422 }
  );
}
