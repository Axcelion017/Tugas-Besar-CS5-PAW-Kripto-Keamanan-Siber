// features/medical-records/patient-lookup/types.ts
// Tipe & konstanta prioritas daftar pasien dokter DPJP

export interface DoctorPatientItem {
  id: string;
  nik: string;
  name: string;
  mrn: string;
  gender: string;
  bloodType: string;
  birthDate: string | null;
  allergies: string[];
  phone: string;
  totalVisits: number;
  latestVisitDate: string;
  latestDiagnosis: string;
  documentStatus: "SIGNED" | "UNSIGNED";
  queueStatus: "IN_QUEUE" | "IDLE";
  activeAppointmentId: string | null;
  hasAccessGrant: boolean;
  recordsCount: number;
  triaseLevel?: "MERAH" | "KUNING" | "HIJAU";
}

export interface DoctorPatientStats {
  totalPatients: number;
  totalAntrean: number;
  unsignedCount: number;
  signedCount: number;
}

export const PRIORITY_RANK: Record<"MERAH" | "KUNING" | "HIJAU", number> = {
  MERAH: 0,
  KUNING: 1,
  HIJAU: 2,
};
