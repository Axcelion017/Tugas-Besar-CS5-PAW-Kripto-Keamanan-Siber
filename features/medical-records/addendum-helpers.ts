import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  CanonicalSoapPayload,
  decryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";
import {
  assertFaskesNotQuarantined,
  hasActiveEncounterForDoctor,
  hasValidGrantForDoctor,
} from "@/features/medical-records/helpers";

export interface AuthorizedAddendumContext {
  ok: true;
  patient: {
    id: string;
    encryptionKeyHex: string;
  };
  targetRecord: {
    id: string;
    faskesId: string;
    appointmentId: string | null;
    primaryIcd10: string;
    diagnosisShort: string;
    encryptedPayload: string;
    ivHex: string;
    hmacDigest: string;
    version: number;
  } | null;
}

export async function resolveAuthorizedAddendumContext(params: {
  patientId: string;
  recordId?: string;
  actorRole: "nakes" | "staf" | "admin" | "pasien";
  doctorId: string;
  faskesId: string;
  actionLabel: string;
}): Promise<AuthorizedAddendumContext | { ok: false; message: string }> {
  const patient = await prisma.patient.findUnique({
    where: { id: params.patientId },
    include: { accessGrants: true, appointments: true },
  });
  if (!patient) {
    return { ok: false, message: "Data pasien tidak ditemukan." };
  }

  const killSwitch = await assertFaskesNotQuarantined(params.faskesId, params.actionLabel);
  if (!killSwitch.ok) {
    return { ok: false, message: killSwitch.message };
  }

  if (params.actorRole === "nakes") {
    const allowed =
      hasValidGrantForDoctor(patient.accessGrants, params.doctorId, params.faskesId) ||
      hasActiveEncounterForDoctor(patient.appointments, params.doctorId);
    if (!allowed) {
      return {
        ok: false,
        message: "403 Forbidden: Tidak ada izin consent atau encounter aktif untuk pasien ini.",
      };
    }
  }

  const targetRecord = params.recordId
    ? await prisma.medicalRecord.findUnique({ where: { id: params.recordId } })
    : await prisma.medicalRecord.findFirst({
        where: { patientId: params.patientId },
        orderBy: { createdAt: "desc" },
      });

  return {
    ok: true,
    patient: {
      id: patient.id,
      encryptionKeyHex: patient.encryptionKeyHex,
    },
    targetRecord: targetRecord
      ? {
          id: targetRecord.id,
          faskesId: targetRecord.faskesId,
          appointmentId: targetRecord.appointmentId,
          primaryIcd10: targetRecord.primaryIcd10,
          diagnosisShort: targetRecord.diagnosisShort,
          encryptedPayload: targetRecord.encryptedPayload,
          ivHex: targetRecord.ivHex,
          hmacDigest: targetRecord.hmacDigest,
          version: targetRecord.version,
        }
      : null,
  };
}

export async function decryptExistingBasePayload(
  targetRecord: AuthorizedAddendumContext["targetRecord"],
  patient: AuthorizedAddendumContext["patient"],
  fallbackPayload: CanonicalSoapPayload
): Promise<CanonicalSoapPayload> {
  if (!targetRecord) return fallbackPayload;

  const decrypted = await decryptMedicalRecordPayload(
    {
      encryptedPayload: targetRecord.encryptedPayload,
      ivHex: targetRecord.ivHex,
      hmacDigest: targetRecord.hmacDigest,
    },
    patient.encryptionKeyHex,
    { patientId: patient.id, recordId: targetRecord.id, version: targetRecord.version }
  );

  return decrypted.ok ? decrypted.data : fallbackPayload;
}
