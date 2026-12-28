// components/clinical/print/types.ts
// Kontrak data terstruktur untuk Resume Medis Elektronik A4 (Permenkes RI No. 24/2022)

export interface PrintableRecordData {
  recordId: string;
  faskesNama: string;
  faskesAlamat?: string;
  faskesKota?: string;
  faskesKontak?: string;
  patientNama: string;
  patientNik: string;
  patientMrn: string;
  patientBirthDate?: string;
  patientAge?: number | string;
  patientGender?: string;
  patientBloodType?: string;
  penjaminBiaya?: string;
  tanggalPeriksa: string;
  poli: string;
  dokterNama: string;
  dokterSpecialty?: string;
  dokterStr?: string;
  dokterSip?: string;
  perawatNama?: string;
  perawatNip?: string;
  perawatPosisi?: string;
  triaseLevel?: string;
  triageVitals?: {
    systolic?: number;
    diastolic?: number;
    heartRate?: number;
    temperature?: number;
    spo2?: number;
    respiratoryRate?: number;
    painScale?: number;
    beratBadan?: number;
    tinggiBadan?: number;
  };
  tindakanStaf?: string;
  subjective?: string;
  rpsHistory?: string;
  diagnosisIcd10?: string;
  diagnosisShort: string;
  prosedurIcd9?: string;
  tindakanMedis?: string;
  prescriptions?: string[];
  catatanFarmasi?: string;
  edukasiDokter?: string;
  suratKeteranganSakit?: {
    diberikan: boolean;
    lamaHari?: number;
    mulaiTanggal?: string;
    sampaiTanggal?: string;
  };
  suratRujukan?: {
    isRujukan: boolean;
    tujuanFaskes?: string;
    poliTujuan?: string;
    alasanRujukan?: string;
  };
  billing?: {
    biayaKonsultasi?: number;
    biayaTindakan?: number;
    biayaObat?: number;
    totalBiaya?: number;
    statusKlaim?: string;
  };
  version: number;
  addendumReason?: string;
}
