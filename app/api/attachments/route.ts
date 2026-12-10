import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/features/auth/guard";
import {
  createAttachmentAuthorized,
  getAttachmentByIdAuthorized,
} from "@/lib/api/services/attachments-service";

const LegacyAttachmentUploadSchema = z.object({
  medicalRecordId: z.string({ message: "medicalRecordId wajib diisi." }).min(3),
  title: z.string({ message: "Judul lampiran wajib diisi." }).min(2).max(160),
  type: z.enum(["RONTGEN", "USG", "LAB", "EKG", "FOTO_KLINIS"], {
    message: "Tipe citra medis harus salah satu dari RONTGEN, USG, LAB, EKG, atau FOTO_KLINIS.",
  }),
  encryptedBlobHex: z
    .string({ message: "encryptedBlobHex wajib berupa hex valid." })
    .regex(/^[0-9a-fA-F]+$/, { message: "Blob terenkripsi wajib berformat hex." }),
  ivHex: z
    .string({ message: "ivHex wajib 24 karakter hex." })
    .regex(/^[0-9a-fA-F]{24}$/, { message: "IV wajib 96-bit (24 karakter hex)." }),
  hmacDigest: z
    .string({ message: "hmacDigest wajib 64 karakter hex." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "HMAC wajib 64 karakter hex." }),
  mimeType: z.string({ message: "mimeType wajib diisi." }).min(3),
  binaryHmac: z.string({ message: "binaryHmac harus string." }).optional(),
  fileSizeBytes: z.number({ message: "fileSizeBytes harus angka." }).int().positive().optional(),
  notes: z.string({ message: "notes harus string." }).optional(),
});

/**
 * Alias kompatibilitas `/api/attachments` (mendelegasikan ke `attachments-service.ts`).
 * Jalur REST API v1 kanonikal (RFC 9457):
 * - GET/POST `/api/v1/medical-records/[id]/attachments`
 * - GET `/api/v1/attachments/[id]`
 */
export async function GET(request: NextRequest) {
  const auth = await requireSession(["pasien", "nakes", "staf", "admin"], "api:attachments:get");
  if (!auth.ok) {
    return NextResponse.json({ success: false, message: auth.message }, { status: auth.status });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { success: false, message: "Parameter query `id` lampiran wajib disertakan." },
      { status: 400 }
    );
  }

  const result = await getAttachmentByIdAuthorized(id, {
    session: auth.session,
    role: auth.role,
    resourcePath: `/api/attachments?id=${id}`,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message },
      { status: result.status }
    );
  }

  return NextResponse.json({ success: true, data: result.data }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const auth = await requireSession(["nakes", "staf", "admin"], "api:attachments:post");
  if (!auth.ok) {
    return NextResponse.json({ success: false, message: auth.message }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, message: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = LegacyAttachmentUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message || "Format unggahan lampiran tidak valid.",
      },
      { status: 400 }
    );
  }

  const result = await createAttachmentAuthorized(parsed.data, { session: auth.session });
  if (!result.ok) {
    const legacyStatus = result.status === 422 ? 400 : result.status;
    return NextResponse.json(
      { success: false, message: result.message },
      { status: legacyStatus }
    );
  }

  return NextResponse.json({ success: true, data: result.data }, { status: 201 });
}
