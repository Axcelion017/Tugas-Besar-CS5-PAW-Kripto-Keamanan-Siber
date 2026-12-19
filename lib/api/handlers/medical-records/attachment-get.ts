import "server-only";
import { NextRequest } from "next/server";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { getAttachmentByIdAuthorized } from "@/lib/api/services/attachments-service";

export type AttachmentRouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/attachments/[id]
 * Mengunduh satu lampiran citra medis terenkripsi berdasarkan ID dengan Anti-BOLA & RFC 9457.
 */
export async function handleGetAttachment(
  request: NextRequest,
  context: AttachmentRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(
    request,
    ["pasien", "nakes", "staf", "admin"],
    `GET ${instance}`
  );
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Lampiran Medis", instance);
  if (!validId.ok) return validId.response;

  try {
    const meta = extractRequestMeta(request);
    const result = await getAttachmentByIdAuthorized(validId.id, {
      session: auth.session,
      role: auth.role,
      resourcePath: instance,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (!result.ok) {
      return problemResponse({
        slug: result.status === 404 ? "not-found" : "forbidden",
        title: result.status === 404 ? "Resource Not Found" : "Forbidden",
        status: result.status,
        detail: result.message,
        instance,
      });
    }

    return jsonOk(result.data);
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Lampiran Medis");
  }
}
