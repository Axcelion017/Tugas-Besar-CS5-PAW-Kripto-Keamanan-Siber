// features/medical-records/patient-record-detail/record-detail-mapper.ts
// Tipe, mapper DTO single medical record, & builder resume cetak A4

import type { EncryptedMedicalRecord } from "@/lib/types";
import type { CanonicalSoapPayload } from "@/features/medical-records/crypto-service";
import type { PrintableRecordData } from "@/components/clinical/PrintableMedicalResume";
import type { UserSession } from "@/lib/auth/auth";

export interface EnrichedRecordDetail extends EncryptedMedicalRecord {
  dokterSip?: string;
  dokterSpecialty?: string;
  perawatNama?: string;
  perawatNip?: string;
  perawatPosisi?: string;
  tindakanStaf?: string;
  faskesAlamat?: string;
  faskesKontak?: string;
  signatureHex?: string | null;
  signingKeyId?: string | null;
  signedAt?: string | null;
  signatureAlgorithm?: string | null;
}

interface RawSingleRecord {
  id: string;
  patientId: string;
  patient?: { name?: string };
  faskesId: string;
  faskes?: { nama?: string; alamat?: string; kontak?: string };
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
  signatureHex?: string | null;
  signingKeyId?: string | null;
  signedAt?: string | null;
  signatureAlgorithm?: string | null;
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

export function mapDbSingleRecord(raw: unknown): EnrichedRecordDetail {
  const r = raw as RawSingleRecord;
  return {
    recordId: r.id,
    patientId: r.patientId,
    patientName: r.patient?.name || "Pasien",
    faskesId: r.faskesId,
    faskesNama: r.faskes?.nama || "RSUP Dr. Sardjito",
    faskesAlamat: r.faskes?.alamat || "Jl. Kesehatan No. 1, Yogyakarta",
    faskesKontak: r.faskes?.kontak || "(0274) 587333",
    dokterNama: r.doctor?.name || "dr. Andi Pratama, Sp.PD",
    dokterSpecialty: r.doctor?.specialty || "Spesialis Penyakit Dalam (Internal Medicine)",
    dokterStr: r.doctor?.strNumber || "31.1.1.100.2.22.123456",
    dokterSip: r.doctor?.sipNumber || "503/SIP.DOKTER/2026/014",
    perawatNama: r.appointment?.triageAssessment?.assessedBy?.name || "Ns. Maya Indah, S.Kep",
    perawatNip: r.appointment?.triageAssessment?.assessedBy?.nip || "198804122015022001",
    perawatPosisi:
      r.appointment?.triageAssessment?.assessedBy?.posisi || "Perawat Pelaksana Triase & Admisi",
    tindakanStaf:
      r.appointment?.triageAssessment?.catatanPerawat ||
      "Pengkajian fisik awal, pengukuran tensi & nadi, pemantauan saturasi O2, dan penentuan prioritas triase",
    primaryIcd10: r.primaryIcd10,
    diagnosisShort: r.diagnosisShort,
    encryptedPayload: r.encryptedPayload,
    ivHex: r.ivHex,
    hmacDigest: r.hmacDigest,
    signatureHex: r.signatureHex ?? null,
    signingKeyId: r.signingKeyId ?? null,
    signedAt: r.signedAt ?? null,
    signatureAlgorithm: r.signatureAlgorithm ?? null,
    timestamp:
      new Date(r.createdAt).toLocaleString("id-ID", {
        day: "numeric",
        month: "long",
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
  };
}

export function buildPrintableResumeData(
  record: EnrichedRecordDetail,
  decryptedData: CanonicalSoapPayload | null,
  session: UserSession | null
): PrintableRecordData {
  return {
    recordId: record.recordId,
    faskesNama: record.faskesNama,
    faskesAlamat: record.faskesAlamat,
    patientNama: record.patientName,
    patientNik: session?.nik || "3171012304800001",
    patientMrn: "MRN-2026-00101",
    patientBloodType: session?.bloodType || "O+",
    penjaminBiaya: "BPJS Kesehatan (JKN)",
    tanggalPeriksa: record.timestamp,
    poli: "Poli Penyakit Dalam",
    dokterNama: record.dokterNama,
    dokterSpecialty: record.dokterSpecialty,
    dokterStr: record.dokterStr,
    dokterSip: record.dokterSip,
    perawatNama: record.perawatNama,
    perawatNip: record.perawatNip,
    perawatPosisi: record.perawatPosisi,
    tindakanStaf: record.tindakanStaf,
    triaseLevel: "HIJAU (Non-Urgent)",
    triageVitals: decryptedData?.vitalSigns || {
      systolic: 120,
      diastolic: 80,
      heartRate: 75,
      temperature: 36.5,
      spo2: 98,
    },
    subjective: decryptedData?.subjective || "Pasien mengeluhkan pusing dan lemas",
    diagnosisIcd10: (decryptedData?.assessment?.icd10 as string) || record.primaryIcd10,
    diagnosisShort: record.diagnosisShort,
    prosedurIcd9: "89.52",
    tindakanMedis: "Pemeriksaan EKG dan Edukasi Pola Makan",
    prescriptions: decryptedData?.plan?.resep || ["Amlodipine 10mg 1x1"],
    edukasiDokter:
      (decryptedData?.plan?.tindakan as string) ||
      "Kontrol tensi rutin dan patuhi anjuran pola makan sehat.",
    billing: {
      biayaKonsultasi: 100000,
      biayaTindakan: 50000,
      biayaObat: 85000,
      totalBiaya: 235000,
      statusKlaim: "DITANGGUNG BPJS KESEHATAN",
    },
    version: record.version,
    addendumReason: record.addendumReason,
  };
}
