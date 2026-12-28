// features/medical-records/patient-history/types.ts
// Tipe & mapper berkas RME pasien dari PostgreSQL untuk tampilan riwayat terenkripsi

import type { EncryptedMedicalRecord } from "@/lib/types";

export interface EnrichedMedicalRecord extends EncryptedMedicalRecord {
  dokterSip?: string;
  dokterSpecialty?: string;
  perawatNama?: string;
  perawatNip?: string;
  perawatPosisi?: string;
  tindakanStaf?: string;
}

interface RawDbMedicalRecord {
  id: string;
  patientId: string;
  patient?: { name?: string };
  faskesId: string;
  faskes?: { nama?: string; alamat?: string };
  doctor?: { name?: string; specialty?: string; strNumber?: string; sipNumber?: string };
  appointment?: {
    triageAssessment?: {
      assessedBy?: { name?: string; nip?: string; posisi?: string };
      catatanPerawat?: string;
    };
  };
  primaryIcd10: string;
  diagnosisShort: string;
  encryptedPayload: string;
  ivHex: string;
  hmacDigest: string;
  createdAt: string;
  version: number;
  addendumReason?: string | null;
  medicalImages?: Array<{
    id: string;
    title: string;
    type: "RONTGEN" | "USG" | "LAB" | "EKG" | "FOTO_KLINIS";
    encryptedBlobHex: string;
    ivHex: string;
    hmacDigest: string;
    mimeType: string;
    notes?: string | null;
    createdAt: string;
  }>;
}

export function mapDbMedicalRecords(
  rows: unknown[],
  fallbackPatientName: string
): EnrichedMedicalRecord[] {
  return (rows as RawDbMedicalRecord[]).map((r) => ({
    recordId: r.id,
    patientId: r.patientId,
    patientName: r.patient?.name || fallbackPatientName,
    faskesId: r.faskesId,
    faskesNama: r.faskes?.nama || "Fasilitas Kesehatan Terdaftar",
    dokterNama: r.doctor?.name || "Dokter Pemeriksa (DPJP)",
    dokterStr: r.doctor?.strNumber || "-",
    dokterSip: r.doctor?.sipNumber || "-",
    dokterSpecialty: r.doctor?.specialty || "Poliklinik Spesialis",
    perawatNama: r.appointment?.triageAssessment?.assessedBy?.name || "Perawat Triase",
    perawatNip: r.appointment?.triageAssessment?.assessedBy?.nip || "-",
    perawatPosisi:
      r.appointment?.triageAssessment?.assessedBy?.posisi || "Perawat Triase & Admisi",
    tindakanStaf:
      r.appointment?.triageAssessment?.catatanPerawat ||
      "Pengkajian tanda vital fisik & penapisan triase awal",
    primaryIcd10: r.primaryIcd10,
    diagnosisShort: r.diagnosisShort,
    encryptedPayload: r.encryptedPayload,
    ivHex: r.ivHex,
    hmacDigest: r.hmacDigest,
    timestamp:
      new Date(r.createdAt).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB",
    version: r.version,
    addendumReason: r.addendumReason || undefined,
    medicalImages: r.medicalImages?.map((img) => ({
      id: img.id,
      title: img.title,
      type: img.type,
      encryptedBlobHex: img.encryptedBlobHex,
      ivHex: img.ivHex,
      hmacDigest: img.hmacDigest,
      mimeType: img.mimeType,
      timestamp: new Date(img.createdAt).toLocaleDateString("id-ID"),
      notes: img.notes || undefined,
    })),
  }));
}
