// features/referrals/components/referral-constants.ts
// Konstanta & tipe bersama domain surat rujukan lintas faskes (Dokter DPJP & Staf Admisi)

export interface HandledPatientOption {
  id: string;
  name: string;
  nik: string;
  mrn: string;
  allergies: string[];
  latestDiagnosis: string;
  queueStatus: "IN_QUEUE" | "IDLE";
  hasAccessGrant: boolean;
  triaseLevel: "MERAH" | "KUNING" | "HIJAU";
}

export interface ReferralFaskesOption {
  id: string;
  nama: string;
  tipe: string;
  status: string;
}

export const URGENCY_OPTIONS = [
  { id: "RUTIN", label: "Rutin (7 Hari)", desc: "Evaluasi terjadwal poli tujuan" },
  { id: "MENDESAK", label: "Mendesak (24 Jam)", desc: "Perlu peninjauan spesialis segera" },
  { id: "GAWAT_DARURAT", label: "Gawat Darurat (IGD)", desc: "Transfer segera dengan pendampingan" },
] as const;

export const REFERRAL_PRIORITY_RANK: Record<"MERAH" | "KUNING" | "HIJAU", number> = {
  MERAH: 0,
  KUNING: 1,
  HIJAU: 2,
};
