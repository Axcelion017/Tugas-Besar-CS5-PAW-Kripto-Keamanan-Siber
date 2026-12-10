import "server-only";
import { prisma } from "@/lib/db/prisma";
import { AppointmentStatus, AuditAction, AuditSeverity, FaskesStatus } from "@prisma/client";
import { recordSecurityAuditBestEffort, type NormalizedRole } from "@/features/auth/guard";
import {
  EMPTY_SHA256_HMAC,
  STATIC_FORBIDDEN_IV,
  decryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { UserSession } from "@/lib/auth/types";

export interface OutboxSyncItemInput {
  recordId: string;
  patientId: string;
  encounterId?: string | null;
  faskesId?: string;
  primaryIcd10: string;
  diagnosisShort: string;
  encryptedPayload: string;
  ivHex: string;
  hmacDigest: string;
  version: number;
}

export interface OutboxSyncItemResult {
  recordId: string;
  status: "SYNCED" | "ALREADY_EXISTS" | "REJECTED";
  reason?: string;
}

export type OutboxSyncBatchOutcome =
  | {
      ok: false;
      status: 403;
      message: string;
    }
  | {
      ok: true;
      syncedCount: number;
      rejectedCount: number;
      results: OutboxSyncItemResult[];
    };

export async function processOutboxSyncBatch(
  items: OutboxSyncItemInput[],
  actor: { session: UserSession; role: NormalizedRole; resourcePrefix: string }
): Promise<OutboxSyncBatchOutcome> {
  const activeFaskesId = actor.session.faskesId || "FAS-01";
  const faskes = await prisma.faskes.findUnique({
    where: { id: activeFaskesId },
    select: { id: true, nama: true, status: true },
  });

  if (faskes?.status === FaskesStatus.QUARANTINED) {
    return {
      ok: false,
      status: 403,
      message: `403 Forbidden (Kill-Switch Siber): ${faskes.nama} sedang berstatus KARANTINA. Sinkronisasi outbox ditangguhkan.`,
    };
  }

  const results: OutboxSyncItemResult[] = [];

  for (const item of items) {
    if (
      item.ivHex.toLowerCase() === STATIC_FORBIDDEN_IV ||
      item.hmacDigest.toLowerCase() === EMPTY_SHA256_HMAC
    ) {
      results.push({
        recordId: item.recordId,
        status: "REJECTED",
        reason: "Ditolak: IV statis atau HMAC kosong tidak diperbolehkan.",
      });
      continue;
    }

    const existing = await prisma.medicalRecord.findUnique({
      where: { id: item.recordId },
      select: { id: true },
    });
    if (existing) {
      results.push({
        recordId: item.recordId,
        status: "ALREADY_EXISTS",
        reason: "Berkas sudah tercatat di PostgreSQL sebelumnya.",
      });
      continue;
    }

    const patient = await prisma.patient.findUnique({
      where: { id: item.patientId },
      select: { id: true, name: true, encryptionKeyHex: true },
    });
    if (!patient) {
      results.push({
        recordId: item.recordId,
        status: "REJECTED",
        reason: `Pasien ${item.patientId} tidak ditemukan di basis data.`,
      });
      continue;
    }

    const verified = await decryptMedicalRecordPayload(
      {
        encryptedPayload: item.encryptedPayload,
        ivHex: item.ivHex,
        hmacDigest: item.hmacDigest,
      },
      patient.encryptionKeyHex,
      {
        patientId: patient.id,
        recordId: item.recordId,
        version: item.version,
      }
    );

    if (!verified.ok) {
      await recordSecurityAuditBestEffort({
        actorId: actor.session.id,
        actorName: actor.session.name,
        actorRole: actor.role,
        action: AuditAction.HMAC_MISMATCH,
        targetResource: `${actor.resourcePrefix}/${item.recordId}`,
        severity: AuditSeverity.CRITICAL,
        detail: `Sinkronisasi offline ditolak (${verified.errorCode}): ${verified.message}`,
      });
      results.push({
        recordId: item.recordId,
        status: "REJECTED",
        reason: `Gagal verifikasi integritas HMAC/AEAD (${verified.errorCode}).`,
      });
      continue;
    }

    const doctorId = actor.role === "nakes" ? actor.session.id : "DOC-01";
    const targetFaskesId = item.faskesId || activeFaskesId;
    const validAppointment = item.encounterId
      ? await prisma.appointment.findUnique({
          where: { id: item.encounterId },
          select: { id: true },
        })
      : null;

    await prisma.$transaction(async (tx) => {
      await tx.medicalRecord.create({
        data: {
          id: item.recordId,
          patientId: patient.id,
          doctorId,
          faskesId: targetFaskesId,
          appointmentId: validAppointment?.id || null,
          primaryIcd10: item.primaryIcd10,
          diagnosisShort: item.diagnosisShort,
          encryptedPayload: item.encryptedPayload,
          ivHex: item.ivHex,
          hmacDigest: item.hmacDigest,
          version: item.version,
          vitalSignsTrend: verified.data.vitalSigns
            ? {
                ...verified.data.vitalSigns,
                recordedAt: new Date().toISOString(),
              }
            : undefined,
          claimStatus: "DRAFT",
        },
      });

      if (validAppointment) {
        await tx.appointment.update({
          where: { id: validAppointment.id },
          data: { status: AppointmentStatus.COMPLETED },
        });
      }
    });

    await recordSecurityAuditBestEffort({
      actorId: actor.session.id,
      actorName: actor.session.name,
      actorRole: actor.role,
      action: AuditAction.WRITE_RME,
      targetResource: `${actor.resourcePrefix}/${item.recordId}`,
      severity: AuditSeverity.INFO,
      detail: `PWA Background Sync: Berkas offline ${item.recordId} untuk pasien ${patient.id} lolos verifikasi AEAD+HMAC dan tersimpan ke PostgreSQL.`,
    });

    results.push({
      recordId: item.recordId,
      status: "SYNCED",
    });
  }

  safeRevalidate(["/nakes", "/nakes/offline-sync", "/pasien/rekam-medis"]);

  const syncedCount = results.filter(
    (r) => r.status === "SYNCED" || r.status === "ALREADY_EXISTS"
  ).length;

  return {
    ok: true,
    syncedCount,
    rejectedCount: results.length - syncedCount,
    results,
  };
}
