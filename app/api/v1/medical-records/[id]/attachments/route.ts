import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { CreateAttachmentApiSchema } from "@/lib/validations/api-v1";
import { createAttachmentAuthorized } from "@/lib/api/services/attachments-service";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import {
  hasActiveEncounterForDoctor,
  hasValidGrantForDoctor,
} from "@/features/medical-records/helpers";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/medical-records/[id]/attachments
 * Daftar lampiran citra medis terenkripsi pada rekam medis `[id]` dengan penegakan Anti-BOLA.
 */
export async function GET(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "nakes", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Rekam Medis", instance);
  if (!validId.ok) return validId.response;

  try {
    const record = await prisma.medicalRecord.findUnique({
      where: { id: validId.id },
      include: {
        patient: {
          include: {
            accessGrants: true,
            appointments: true,
          },
        },
        medicalImages: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!record) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Rekam medis '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    let allowed = false;
    if (auth.role === "admin") {
      allowed = true;
    } else if (auth.role === "pasien") {
      allowed = record.patientId === auth.session.id;
    } else if (auth.role === "nakes") {
      allowed =
        record.doctorId === auth.session.id ||
        hasValidGrantForDoctor(record.patient.accessGrants, auth.session.id, auth.session.faskesId) ||
        hasActiveEncounterForDoctor(record.patient.appointments, auth.session.id);
    }

    if (!allowed) {
      const meta = extractRequestMeta(request);
      await recordSecurityAuditBestEffort({
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        action: AuditAction.IDOR_BLOCKED,
        targetResource: instance,
        severity: AuditSeverity.CRITICAL,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        detail: `BOLA Guard: ${auth.role} ${auth.session.id} mencoba membaca lampiran RME ${validId.id} milik pasien ${record.patientId}.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak memiliki izin akses untuk membaca lampiran rekam medis ini.",
        instance,
      });
    }

    return jsonOk(
      record.medicalImages.map((img) => ({
        id: img.id,
        medicalRecordId: img.medicalRecordId,
        title: img.title,
        type: img.type,
        mimeType: img.mimeType,
        ...(auth.role === "admin" ? {} : { encryptedBlobHex: img.encryptedBlobHex }),
        ivHex: img.ivHex,
        hmacDigest: img.hmacDigest,
        binaryHmac: img.binaryHmac,
        fileSizeBytes: img.fileSizeBytes ? Number(img.fileSizeBytes) : null,
        notes: img.notes,
        createdAt: img.createdAt.toISOString(),
      }))
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Lampiran Medis");
  }
}

/**
 * POST /api/v1/medical-records/[id]/attachments
 * Mengunggah lampiran citra medis terenkripsi (AES-256-GCM + HKDF HMAC) ke rekam medis `[id]`.
 */
export async function POST(request: NextRequest, context: RouteParams) {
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
