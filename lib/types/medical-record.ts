// lib/types/medical-record.ts
// Tipe domain Rekam Medis Elektronik (RME) Terenkripsi & Lampiran Citra Medis

import type { VitalSigns } from "./appointment";

export interface EncryptedMedicalImage {
  id: string;
  title: string;
  type: "RONTGEN" | "USG" | "LAB" | "EKG" | "FOTO_KLINIS";
  encryptedBlobHex: string;
  ivHex: string;
  hmacDigest: string;
  mimeType: string;
  timestamp: string;
  notes?: string;
}

export interface MedicalRecordSOAP {
  subjective: string;
  vitalSigns: VitalSigns;
  assessment: {
    icd10Code: string;
    diagnosisDescription: string;
  };
  plan: {
    tindakan: string;
    resep: string[];
    anjuran: string;
  };
  meta: {
    dokterId: string;
    dokterNama: string;
    dokterStr: string;
    faskesId: string;
    faskesNama: string;
    timestamp: string;
  };
}

export interface EncryptedMedicalRecord {
  recordId: string;
  patientId: string;
  patientName: string;
  faskesId: string;
  faskesNama: string;
  dokterStr: string;
  dokterNama: string;
  primaryIcd10: string;
  diagnosisShort: string;
  encryptedPayload: string;
  ivHex: string;
  hmacDigest: string;
  timestamp: string;
  isOfflineCreated?: boolean;
  version: number;
  parentRecordId?: string;
  addendumReason?: string;
  isBreakGlass?: boolean;
  breakGlassReason?: string;
  medicalImages?: EncryptedMedicalImage[];
}
