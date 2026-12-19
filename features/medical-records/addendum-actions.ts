"use server";

import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/features/auth/guard";
import {
  CanonicalSoapPayload,
  encryptMedicalAttachment,
  encryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";
import {
  decryptExistingBasePayload,
  resolveAuthorizedAddendumContext,
} from "@/features/medical-records/addendum-helpers";
import { trySignMedicalRecordForDoctor } from "@/features/keys/signing-service";

export async function addPrescriptionToMedicalRecordServerAction(params: {
  patientId: string;
  recordId?: string;
  prescriptions: string[];
  doctorId?: string;
}) {
  const auth = await requireSession(["nakes"], `addPrescription:${params.patientId}`);
  if (!auth.ok) return { success: false, message: auth.message };

  const docId = auth.session.id;
  const faskesId = auth.session.faskesId || "FAS-01";

  try {
    const ctx = await resolveAuthorizedAddendumContext({
      patientId: params.patientId,
      recordId: params.recordId,
      actorRole: auth.role,
      doctorId: docId,
      faskesId,
      actionLabel: "Peresepan obat",
    });
    if (!ctx.ok) return { success: false, message: ctx.message };

    const { patient, targetRecord } = ctx;
    const basePayload = await decryptExistingBasePayload(targetRecord, patient, {
      subjective: "Pemeriksaan dan peresepan obat poliklinik spesialis.",
      vitalSigns: { systolic: 120, diastolic: 80, heartRate: 75, temperature: 36.5, spo2: 98 },
      assessment: { icd10: "Z71.9", desc: "Konsultasi Terapi Farmasi" },
      plan: { resep: [], tindakan: "Konsumsi obat sesuai dosis dan jadwal." },
    });

    const mergedPayload: CanonicalSoapPayload = {
      ...basePayload,
      plan: {
        ...(basePayload.plan || {}),
        resep: Array.from(new Set([...(basePayload.plan?.resep || []), ...params.prescriptions])),
      },
      meta: {
        ...(basePayload.meta || {}),
        dokterId: docId,
        dokterNama: auth.session.name,
        timestamp: new Date().toISOString(),
      },
    };

    const newVersion = targetRecord ? targetRecord.version + 1 : 1;
    const newRecordId = `REC-${Date.now().toString().slice(-6)}`;
    const bundle = await encryptMedicalRecordPayload(mergedPayload, patient.encryptionKeyHex, {
      patientId: patient.id,
      recordId: newRecordId,
      version: newVersion,
    });

    const resolvedFaskes = targetRecord?.faskesId || faskesId;
    const resolvedIcd = targetRecord?.primaryIcd10 || "Z71.9";
    const sigRx = await trySignMedicalRecordForDoctor({
      id: newRecordId,
      patientId: patient.id,
      doctorId: docId,
      faskesId: resolvedFaskes,
      primaryIcd10: resolvedIcd,
      version: newVersion,
      encryptedPayload: bundle.encryptedPayload,
      ivHex: bundle.ivHex,
      hmacDigest: bundle.hmacDigest,
      parentRecordId: targetRecord?.id || null,
    });

    const created = await prisma.medicalRecord.create({
      data: {
        id: newRecordId,
        patientId: patient.id,
        doctorId: docId,
        faskesId: resolvedFaskes,
        appointmentId: targetRecord?.appointmentId || null,
        parentRecordId: targetRecord?.id || null,
        primaryIcd10: resolvedIcd,
        diagnosisShort: targetRecord?.diagnosisShort || "Konsultasi Terapi Farmasi",
        encryptedPayload: bundle.encryptedPayload,
        ivHex: bundle.ivHex,
        hmacDigest: bundle.hmacDigest,
        version: newVersion,
        addendumReason: targetRecord
          ? `Addendum Penambahan Resep Obat oleh ${auth.session.name}`
          : null,
        ...(sigRx ?? {}),
      },
    });

    return {
      success: true,
      message: "Resep obat berhasil dienkripsi AEAD (Addendum) dan disinkronkan ke rekam medis pasien.",
      recordId: created.id,
    };
  } catch (err: unknown) {
    console.warn("Add prescription error:", err);
    return { success: false, message: "Gagal menyimpan resep obat ke rekam medis." };
  }
}

export async function addLabResultToMedicalRecordServerAction(params: {
  patientId: string;
  recordId?: string;
  labTestName: string;
  labResultValue: string;
  referenceRange: string;
  notes?: string;
  doctorId?: string;
}) {
  const auth = await requireSession(["nakes", "staf"], `addLabResult:${params.patientId}`);
  if (!auth.ok) return { success: false, message: auth.message };

  const docId = auth.role === "nakes" ? auth.session.id : "DOC-01";
  const faskesId = auth.session.faskesId || "FAS-01";

  try {
    const ctx = await resolveAuthorizedAddendumContext({
      patientId: params.patientId,
      recordId: params.recordId,
      actorRole: auth.role,
      doctorId: docId,
      faskesId,
      actionLabel: "Input hasil lab",
    });
    if (!ctx.ok) return { success: false, message: ctx.message };

    const { patient } = ctx;
    let targetRecordId = ctx.targetRecord?.id;

    if (!targetRecordId) {
      const newRecordId = `REC-${Date.now().toString().slice(-6)}`;
      const bundle = await encryptMedicalRecordPayload(
        {
          subjective: `Pemeriksaan penunjang laboratorium: ${params.labTestName}`,
          assessment: { icd10: "Z01.7", desc: params.labTestName },
          labResults: [
            {
              test: params.labTestName,
              value: params.labResultValue,
              ref: params.referenceRange,
              notes: params.notes,
            },
          ],
        },
        patient.encryptionKeyHex,
        { patientId: patient.id, recordId: newRecordId, version: 1 }
      );

      const created = await prisma.medicalRecord.create({
        data: {
          id: newRecordId,
          patientId: patient.id,
          doctorId: docId,
          faskesId,
          primaryIcd10: "Z01.7",
          diagnosisShort: `Pemeriksaan Laboratorium: ${params.labTestName}`,
          encryptedPayload: bundle.encryptedPayload,
          ivHex: bundle.ivHex,
          hmacDigest: bundle.hmacDigest,
          version: 1,
        },
      });
      targetRecordId = created.id;
    }

    const imageId = `LAB-${Date.now().toString().slice(-6)}`;
    const rawLabBytes = new TextEncoder().encode(
      JSON.stringify({
        subjective: `Lampiran Hasil Lab: ${params.labTestName}`,
        labResults: [
          {
            test: params.labTestName,
            value: params.labResultValue,
            ref: params.referenceRange,
            notes: params.notes || "Hasil uji laboratorium terverifikasi analis",
          },
        ],
      })
    );
    const encAttachment = await encryptMedicalAttachment(rawLabBytes, patient.encryptionKeyHex, {
      attachmentId: imageId,
      patientId: patient.id,
    });

    await prisma.medicalImage.create({
      data: {
        id: imageId,
        medicalRecordId: targetRecordId,
        title: `Hasil Lab: ${params.labTestName} (${params.labResultValue})`,
        type: "LAB",
        encryptedBlobHex: encAttachment.encryptedBlobHex,
        ivHex: encAttachment.ivHex,
        hmacDigest: encAttachment.hmacDigest,
        binaryHmac: encAttachment.hmacDigest,
        mimeType: "application/json",
        notes: `Nilai: ${params.labResultValue} (Rujukan: ${params.referenceRange}). ${params.notes || ""}`,
      },
    });

    return {
      success: true,
      message: `Hasil LAB ${params.labTestName} berhasil dienkripsi AEAD dan dicatat ke rekam medis pasien.`,
      recordId: targetRecordId,
    };
  } catch (err: unknown) {
    console.warn("Add Lab error:", err);
    return { success: false, message: "Gagal menyimpan hasil laboratorium ke rekam medis." };
  }
}

export async function addProcedureToMedicalRecordServerAction(params: {
  patientId: string;
  recordId?: string;
  icd9Code: string;
  procedureName: string;
  performerRole: "DOKTER" | "STAF";
  notes?: string;
  doctorId?: string;
}) {
  const auth = await requireSession(["nakes", "staf"], `addProcedure:${params.patientId}`);
  if (!auth.ok) return { success: false, message: auth.message };

  const docId = auth.role === "nakes" ? auth.session.id : "DOC-01";
  const faskesId = auth.session.faskesId || "FAS-01";

  try {
    const ctx = await resolveAuthorizedAddendumContext({
      patientId: params.patientId,
      recordId: params.recordId,
      actorRole: auth.role,
      doctorId: docId,
      faskesId,
      actionLabel: "Pencatatan tindakan medis",
    });
    if (!ctx.ok) return { success: false, message: ctx.message };

    const { patient, targetRecord } = ctx;
    const basePayload = await decryptExistingBasePayload(targetRecord, patient, {
      subjective: `Tindakan medis: ${params.procedureName}`,
      assessment: { icd10: "Z01.8", desc: params.procedureName },
      plan: { resep: [], tindakan: "" },
    });

    const existingTindakan = basePayload.plan?.tindakan || "";
    const newEntry = `[${params.icd9Code}] ${params.procedureName} (${params.performerRole})${
      params.notes ? `: ${params.notes}` : ""
    }`;

    const mergedPayload: CanonicalSoapPayload = {
      ...basePayload,
      plan: {
        ...(basePayload.plan || {}),
        tindakan: existingTindakan ? `${existingTindakan} | ${newEntry}` : newEntry,
      },
      meta: {
        ...(basePayload.meta || {}),
        dokterId: docId,
        dokterNama: auth.session.name,
        timestamp: new Date().toISOString(),
      },
    };

    const newVersion = targetRecord ? targetRecord.version + 1 : 1;
    const newRecordId = `REC-${Date.now().toString().slice(-6)}`;
    const bundle = await encryptMedicalRecordPayload(mergedPayload, patient.encryptionKeyHex, {
      patientId: patient.id,
      recordId: newRecordId,
      version: newVersion,
    });

    const procFaskes = targetRecord?.faskesId || faskesId;
    const procIcd = targetRecord?.primaryIcd10 || "Z01.8";
    const sigProc = await trySignMedicalRecordForDoctor({
      id: newRecordId,
      patientId: patient.id,
      doctorId: docId,
      faskesId: procFaskes,
      primaryIcd10: procIcd,
      version: newVersion,
      encryptedPayload: bundle.encryptedPayload,
      ivHex: bundle.ivHex,
      hmacDigest: bundle.hmacDigest,
      parentRecordId: targetRecord?.id || null,
    });

    const created = await prisma.medicalRecord.create({
      data: {
        id: newRecordId,
        patientId: patient.id,
        doctorId: docId,
        faskesId: procFaskes,
        appointmentId: targetRecord?.appointmentId || null,
        parentRecordId: targetRecord?.id || null,
        primaryIcd10: procIcd,
        diagnosisShort:
          targetRecord?.diagnosisShort ||
          `Tindakan ${params.performerRole}: ${params.procedureName}`,
        encryptedPayload: bundle.encryptedPayload,
        ivHex: bundle.ivHex,
        hmacDigest: bundle.hmacDigest,
        version: newVersion,
        addendumReason: targetRecord
          ? `Addendum Tindakan [${params.icd9Code}] oleh ${auth.session.name}`
          : null,
        ...(sigProc ?? {}),
      },
    });

    return {
      success: true,
      message: `Tindakan ${params.procedureName} berhasil dienkripsi AEAD (Addendum) dan dicatat ke rekam medis pasien.`,
      recordId: created.id,
    };
  } catch (err: unknown) {
    console.warn("Add Procedure error:", err);
    return { success: false, message: "Gagal menyimpan tindakan medis ke rekam medis." };
  }
}
