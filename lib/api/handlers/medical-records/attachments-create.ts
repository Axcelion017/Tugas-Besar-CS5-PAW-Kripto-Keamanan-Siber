import "server-only";
import { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { CreateAttachmentApiSchema } from "@/lib/validations/api-v1";
import { createAttachmentAuthorized } from "@/lib/api/services/attachments-service";
import type { MedicalRecordRouteParams } from "./get";

/**
 * POST /api/v1/medical-records/[id]/attachments
 * Mengunggah lampiran citra medis terenkripsi (AES-256-GCM + HKDF HMAC) ke rekam medis `[id]`.
 */
export async function handleCreateMedicalRecordAttachment(
  request: NextRequest,
  context: MedicalRecordRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["nakes", "staf", "admin"], `POST ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Rekam Medis", instance);
  if (!validId.ok) return validId.response;

  const parsed = await parseJsonBody(request, CreateAttachmentApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await createAttachmentAuthorized(
      {
        ...parsed.data,
        medicalRecordId: validId.id,
      },
      { session: auth.session }
    );

    if (!result.ok) {
      return problemResponse({
        slug:
          result.status === 404
            ? "not-found"
            : result.status === 403
            ? "forbidden"
            : "validation-error",
        title:
          result.status === 404
            ? "Resource Not Found"
            : result.status === 403
            ? "Forbidden"
            : "Unprocessable Entity",
        status: result.status,
        detail: result.message,
        instance,
      });
    }

    return jsonOk(result.data, 201, {
      Location: `/api/v1/attachments/${result.data.id}`,
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Lampiran Medis");
  }
}
