import "server-only";
import { prisma } from "@/lib/db/prisma";
import { AuditAction, AuditSeverity, FaskesStatus, ImageType } from "@prisma/client";
import { recordSecurityAuditBestEffort, type NormalizedRole } from "@/features/auth/guard";
import { EMPTY_SHA256_HMAC, STATIC_FORBIDDEN_IV } from "@/features/medical-records/crypto-service";
import type { UserSession } from "@/lib/auth/types";

export interface SerializedAttachment {
  id: string;
  medicalRecordId: string;
  title: string;
  type: ImageType;
  mimeType: string;
  encryptedBlobHex?: string;
  ivHex: string;
  hmacDigest: string;
  binaryHmac: string | null;
  fileSizeBytes: number | null;
  notes: string | null;
  createdAt: string;
}

export async function getAttachmentByIdAuthorized(
  id: string,
  actor: { session: UserSession; role: NormalizedRole; resourcePath: string; ipAddress?: string; userAgent?: string }
): Promise<
  | { ok: true; data: SerializedAttachment }
  | { ok: false; status: 403 | 404; message: string }
> {
  const image = await prisma.medicalImage.findUnique({
    where: { id },
    include: {
      medicalRecord: {
        select: {
          id: true,
          patientId: true,
          doctorId: true,
        },
      },
    },
  });

  if (!image) {
    return { ok: false, status: 404, message: `Lampiran medis '${id}' tidak ditemukan.` };
  }

  if (actor.role === "pasien" && image.medicalRecord.patientId !== actor.session.id) {
    await recordSecurityAuditBestEffort({
      actorId: actor.session.id,
      actorName: actor.session.name,
      actorRole: actor.role,
      action: AuditAction.IDOR_BLOCKED,
      targetResource: actor.resourcePath,
      severity: AuditSeverity.CRITICAL,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      detail: `BOLA Guard: Pasien ${actor.session.id} mencoba mengunduh lampiran medis ${id} milik pasien ${image.medicalRecord.patientId}.`,
    });
    return {
      ok: false,
      status: 403,
      message: "403 Forbidden: Anda tidak berwenang mengakses lampiran medis milik pasien lain.",
    };
  }

  return {
    ok: true,
    data: {
      id: image.id,
      medicalRecordId: image.medicalRecordId,
      title: image.title,
      type: image.type,
      mimeType: image.mimeType,
      ...(actor.role === "admin" ? {} : { encryptedBlobHex: image.encryptedBlobHex }),
      ivHex: image.ivHex,
      hmacDigest: image.hmacDigest,
      binaryHmac: image.binaryHmac,
      fileSizeBytes: image.fileSizeBytes ? Number(image.fileSizeBytes) : null,
      notes: image.notes,
      createdAt: image.createdAt.toISOString(),
    },
  };
}

export async function createAttachmentAuthorized(
  input: {
    medicalRecordId: string;
    title: string;
    type: "RONTGEN" | "USG" | "LAB" | "EKG" | "FOTO_KLINIS";
    encryptedBlobHex: string;
    ivHex: string;
    hmacDigest: string;
    mimeType: string;
    binaryHmac?: string;
    fileSizeBytes?: number;
    notes?: string;
  },
  actor: { session: UserSession }
): Promise<
  | {
      ok: true;
      data: {
        id: string;
        medicalRecordId: string;
        title: string;
        type: ImageType;
        mimeType: string;
        fileSizeBytes: number | null;
        createdAt: string;
      };
    }
  | { ok: false; status: 400 | 403 | 404 | 422; message: string }
> {
  if (
    input.ivHex.toLowerCase() === STATIC_FORBIDDEN_IV ||
    input.hmacDigest.toLowerCase() === EMPTY_SHA256_HMAC
  ) {
    return {
      ok: false,
      status: 422,
      message: "Ditolak: Lampiran wajib dienkripsi dengan IV 96-bit acak dan HMAC-SHA256 valid.",
    };
  }

  const faskesId = actor.session.faskesId || "FAS-01";
  const faskes = await prisma.faskes.findUnique({
    where: { id: faskesId },
    select: { nama: true, status: true },
  });
  if (faskes?.status === FaskesStatus.QUARANTINED) {
    return {
      ok: false,
      status: 403,
      message: `403 Forbidden (Kill-Switch Siber): ${faskes.nama} sedang berstatus KARANTINA.`,
    };
  }

  const record = await prisma.medicalRecord.findUnique({
    where: { id: input.medicalRecordId },
    select: { id: true },
  });
  if (!record) {
    return {
      ok: false,
      status: 404,
      message: `Berkas rekam medis induk '${input.medicalRecordId}' tidak ditemukan.`,
    };
  }

  const imgId = `IMG-${Date.now().toString().slice(-6)}`;
  const created = await prisma.medicalImage.create({
    data: {
      id: imgId,
      medicalRecordId: input.medicalRecordId,
      title: input.title,
      type: input.type as ImageType,
      encryptedBlobHex: input.encryptedBlobHex,
      ivHex: input.ivHex,
      hmacDigest: input.hmacDigest,
      mimeType: input.mimeType,
      binaryHmac: input.binaryHmac || input.hmacDigest,
      fileSizeBytes: input.fileSizeBytes ? BigInt(input.fileSizeBytes) : null,
      notes: input.notes || "Lampiran biner terenkripsi AES-256-GCM + HKDF HMAC",
    },
  });

  return {
    ok: true,
    data: {
      id: created.id,
      medicalRecordId: created.medicalRecordId,
      title: created.title,
      type: created.type,
      mimeType: created.mimeType,
      fileSizeBytes: created.fileSizeBytes ? Number(created.fileSizeBytes) : null,
      createdAt: created.createdAt.toISOString(),
    },
  };
}
