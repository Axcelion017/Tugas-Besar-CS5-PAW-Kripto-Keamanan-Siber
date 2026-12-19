"use server";

import { prisma } from "@/lib/db/prisma";
import {
  AppointmentStatus,
  AuditAction,
  AuditSeverity,
  FaskesStatus,
  GrantEntityType,
  ReferralStatus,
  ReferralUrgency,
} from "@prisma/client";
import { randomInt } from "node:crypto";
import { requireSession, recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import { CreateReferralApiSchema, UpdateReferralApiSchema } from "@/lib/validations/api/clinical-consent";
import { trySignReferralForDoctor } from "@/features/keys/signing-service";

export interface SerializedReferral {
  id: string;
  patientId: string;
  patientName: string;
  patientNik: string;
  issuedByDoctorId: string | null;
  issuedByDoctorName: string | null;
  sourceFaskesId: string;
  sourceFaskesName: string;
  targetFaskesId: string;
  targetFaskesName: string;
  targetSpecialty: string;
  urgency: "RUTIN" | "MENDESAK" | "GAWAT_DARURAT";
  clinicalSummary: string;
  diagnosisIcd10: string | null;
  status: "ISSUED" | "ACCEPTED" | "COMPLETED" | "CANCELLED";
  accessGrantId: string | null;
  receivingAppointmentId: string | null;
  notes: string | null;
  signatureHex: string | null;
  signingKeyId: string | null;
  signedAt: string | null;
  signatureAlgorithm: string | null;
  validUntil: string;
  createdAt: string;
}

export async function getReferralsServerAction(direction?: "incoming" | "outgoing" | "all"): Promise<{
  success: boolean;
  message?: string;
  data: SerializedReferral[];
}> {
  const auth = await requireSession(["pasien", "staf", "nakes", "admin"], "getReferrals");
  if (!auth.ok) return { success: false, message: auth.message, data: [] };

  try {
    const faskesId = auth.session.faskesId || "FAS-01";
    const where =
      auth.role === "pasien"
        ? { patientId: auth.session.id }
        : auth.role === "admin"
        ? {}
        : direction === "incoming"
        ? { targetFaskesId: faskesId }
        : direction === "outgoing"
        ? { sourceFaskesId: faskesId }
        : { OR: [{ sourceFaskesId: faskesId }, { targetFaskesId: faskesId }] };

    const rows = await prisma.referral.findMany({
      where,
      include: {
        patient: { select: { id: true, name: true, nik: true } },
        issuedByDoctor: { select: { id: true, name: true } },
        sourceFaskes: { select: { id: true, nama: true } },
        targetFaskes: { select: { id: true, nama: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return {
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        patientId: r.patientId,
        patientName: r.patient.name,
        patientNik: r.patient.nik,
        issuedByDoctorId: r.issuedByDoctorId,
        issuedByDoctorName: r.issuedByDoctor?.name || null,
        sourceFaskesId: r.sourceFaskesId,
        sourceFaskesName: r.sourceFaskes.nama,
        targetFaskesId: r.targetFaskesId,
        targetFaskesName: r.targetFaskes.nama,
        targetSpecialty: r.targetSpecialty,
        urgency: r.urgency,
        clinicalSummary: r.clinicalSummary,
        diagnosisIcd10: r.diagnosisIcd10,
        status: r.status,
        accessGrantId: r.accessGrantId,
        receivingAppointmentId: r.receivingAppointmentId,
        notes: r.notes,
        signatureHex: r.signatureHex ?? null,
        signingKeyId: r.signingKeyId ?? null,
        signedAt: r.signedAt ? r.signedAt.toISOString() : null,
        signatureAlgorithm: r.signatureAlgorithm ?? null,
        validUntil: r.validUntil.toISOString(),
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (err) {
    console.warn("Get Referrals Error:", err);
    return { success: false, message: "Gagal memuat daftar rujukan dari basis data.", data: [] };
  }
}

export async function createReferralServerAction(rawData: Record<string, unknown>) {
  const auth = await requireSession(["nakes", "staf", "admin"], "createReferral");
  if (!auth.ok) return { success: false, message: auth.message };

  const parsed = CreateReferralApiSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Data penerbitan surat rujukan tidak valid.",
    };
  }

  const data = parsed.data;
  const sourceFaskesId = data.sourceFaskesId || auth.session.faskesId || "FAS-01";
  if (sourceFaskesId === data.targetFaskesId) {
    return { success: false, message: "Faskes tujuan rujukan harus berbeda dari faskes asal." };
  }

  try {
    const [patient, sourceFaskes, targetFaskes] = await Promise.all([
      prisma.patient.findFirst({
        where: { OR: [{ id: data.patientId }, { nik: data.patientId }] },
        select: { id: true, name: true },
      }),
      prisma.faskes.findUnique({ where: { id: sourceFaskesId }, select: { id: true, nama: true, status: true } }),
      prisma.faskes.findUnique({ where: { id: data.targetFaskesId }, select: { id: true, nama: true, status: true } }),
    ]);

    if (!patient) return { success: false, message: "Pasien tidak ditemukan di basis data." };
    if (!sourceFaskes || !targetFaskes) {
      return { success: false, message: "Faskes asal atau faskes tujuan tidak ditemukan." };
    }
    if (sourceFaskes.status === FaskesStatus.QUARANTINED || targetFaskes.status === FaskesStatus.QUARANTINED) {
      return {
        success: false,
        message: "Rujukan ditolak: Faskes asal atau tujuan sedang dalam status KARANTINA (Kill-Switch).",
      };
    }

    const referralId = `REF-${Date.now().toString().slice(-6)}`;
    const grantId = `AG-REF-${Date.now().toString().slice(-5)}`;
    const validUntil = new Date(Date.now() + data.validDays * 24 * 60 * 60 * 1000);
    const issuedByDoctorId = auth.role === "nakes" ? auth.session.id : null;
    const signatureFields = await trySignReferralForDoctor({
      id: referralId,
      patientId: patient.id,
      issuedByDoctorId,
      sourceFaskesId: sourceFaskes.id,
      targetFaskesId: targetFaskes.id,
      targetSpecialty: data.targetSpecialty,
      urgency: data.urgency,
      clinicalSummary: data.clinicalSummary,
      diagnosisIcd10: data.diagnosisIcd10 || null,
      validUntilIso: validUntil.toISOString(),
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.accessGrant.create({
        data: {
          id: grantId,
          patientId: patient.id,
          entityId: targetFaskes.id,
          entityName: targetFaskes.nama,
          entityType: GrantEntityType.FASKES,
          scope: `Rujukan [${data.urgency}] ${data.targetSpecialty}`.slice(0, 100),
          validUntil,
          isRevoked: false,
        },
      });

      return tx.referral.create({
        data: {
          id: referralId,
          patientId: patient.id,
          issuedByDoctorId,
          sourceFaskesId: sourceFaskes.id,
          targetFaskesId: targetFaskes.id,
          targetSpecialty: data.targetSpecialty,
          urgency: data.urgency as ReferralUrgency,
          clinicalSummary: data.clinicalSummary,
          diagnosisIcd10: data.diagnosisIcd10 || null,
          status: ReferralStatus.ISSUED,
          accessGrantId: grantId,
          validUntil,
          ...(signatureFields ?? {}),
        },
      });
    });

    await recordSecurityAuditBestEffort({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.role,
      action: AuditAction.WRITE_RME,
      targetResource: `/api/v1/referrals/${referralId}`,
      severity: AuditSeverity.INFO,
      detail: `Surat rujukan ${referralId} diterbitkan untuk pasien ${patient.name} menuju ${targetFaskes.nama} (${data.targetSpecialty}).`,
    });

    safeRevalidate(["/nakes/rujukan", "/staf/rujukan", "/pasien/consent"]);

    return {
      success: true,
      message: `Surat rujukan ${referralId} ke ${targetFaskes.nama} berhasil diterbitkan di PostgreSQL beserta izin akses sementara.`,
      data: { ...created, validUntil: created.validUntil.toISOString(), createdAt: created.createdAt.toISOString() },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Kesalahan basis data";
    return { success: false, message: `Gagal menerbitkan rujukan: ${msg}` };
  }
}

export async function updateReferralStatusServerAction(
  referralId: string,
  rawData: { status: "ACCEPTED" | "COMPLETED" | "CANCELLED"; notes?: string; createTriageAppointment?: boolean }
) {
  const auth = await requireSession(["staf", "nakes", "pasien", "admin"], `updateReferral:${referralId}`);
  if (!auth.ok) return { success: false, message: auth.message };

  const parsed = UpdateReferralApiSchema.safeParse(rawData);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message || "Pembaruan status rujukan tidak valid." };
  }

  try {
    const existing = await prisma.referral.findUnique({
      where: { id: referralId },
      include: { targetFaskes: { include: { doctors: { take: 1 } } } },
    });
    if (!existing) return { success: false, message: "Berkas rujukan tidak ditemukan." };

    if (auth.role === "pasien" && existing.patientId !== auth.session.id) {
      return { success: false, message: "403 Forbidden: Anda tidak berwenang mengubah rujukan pasien lain." };
    }
    if (existing.status === ReferralStatus.COMPLETED || existing.status === ReferralStatus.CANCELLED) {
      return { success: false, message: `Rujukan berstatus ${existing.status} tidak dapat diubah lagi.` };
    }

    let receivingAppointmentId = existing.receivingAppointmentId;
    const updated = await prisma.$transaction(async (tx) => {
      if (
        parsed.data.status === "ACCEPTED" &&
        parsed.data.createTriageAppointment &&
        !receivingAppointmentId
      ) {
        const fallbackDoc = existing.targetFaskes.doctors[0] || (await tx.doctor.findFirst());
        if (fallbackDoc) {
          const aptId = `APT-REF-${Date.now().toString().slice(-5)}`;
          const now = new Date();
          const jamStr = `${now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB`;
          await tx.appointment.create({
            data: {
              id: aptId,
              patientId: existing.patientId,
              faskesId: existing.targetFaskesId,
              doctorId: fallbackDoc.id,
              tanggal: now,
              jam: jamStr,
              poli: existing.targetSpecialty,
              keluhanAwal: `Rujukan ${existing.id}: ${existing.clinicalSummary}`,
              consentActive: true,
              consentPin: randomInt(100000, 1000000).toString(),
              status: AppointmentStatus.WAITING_TRIAGE,
              checkInTime: now,
            },
          });
          receivingAppointmentId = aptId;
        }
      }

      return tx.referral.update({
        where: { id: referralId },
        data: {
          status: parsed.data.status as ReferralStatus,
          notes: parsed.data.notes ?? existing.notes,
          receivingAppointmentId,
        },
      });
    });

    safeRevalidate(["/staf", "/staf/rujukan", "/staf/triase", "/nakes/rujukan"]);

    return {
      success: true,
      message: `Status rujukan ${referralId} diperbarui menjadi ${parsed.data.status}.${
        receivingAppointmentId ? ` Antrean triase ${receivingAppointmentId} otomatis diterbitkan.` : ""
      }`,
      data: { ...updated, validUntil: updated.validUntil.toISOString(), createdAt: updated.createdAt.toISOString() },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Kesalahan basis data";
    return { success: false, message: `Gagal memperbarui status rujukan: ${msg}` };
  }
}
