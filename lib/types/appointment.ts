// lib/types/appointment.ts
// Tipe domain Antrean Kunjungan, Tanda Vital, & Triase Klinis

export type TriaseLevel = "HIJAU" | "KUNING" | "MERAH";

export interface VitalSigns {
  systolic: number;
  diastolic: number;
  heartRate: number;
  temperature: number;
  respiratoryRate: number;
  spo2: number;
  beratBadan?: number;
  tinggiBadan?: number;
}

export type AppointmentStatus =
  | "PENDING_ARRIVAL"
  | "WAITING_TRIAGE"
  | "WAITING_DOCTOR"
  | "IN_EXAMINATION"
  | "WAITING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export interface Appointment {
  id: string;
  pasienId: string;
  pasienNama: string;
  pasienNik: string;
  faskesId: string;
  faskesNama: string;
  dokterId: string;
  dokterNama: string;
  dpjpId?: string;
  dpjpNama?: string;
  poli: string;
  tanggal: string;
  jam: string;
  keluhanAwal: string;
  status: AppointmentStatus;
  consentActive: boolean;
  consentPin?: string;
  triaseLevel?: TriaseLevel;
  triaseVitals?: VitalSigns;
  checkInTime?: string;
}
