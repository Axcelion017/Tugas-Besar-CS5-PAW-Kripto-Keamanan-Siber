// lib/types/patient.ts
// Tipe domain Pasien, Anggota Keluarga (Family Proxy), & kalkulasi usia deterministik

export interface FamilyMember {
  id: string;
  name: string;
  relation: "Anak" | "Orang Tua" | "Pasangan";
  nik: string;
  age: number;
}

export interface Patient {
  id: string;
  nik: string;
  name: string;
  birthDate?: string;
  age: number;
  gender: "L" | "P";
  mrn: string;
  bloodType: string;
  allergies: string[];
  emergencyContact: { name: string; relation: string; phone: string };
  lastVisit: string;
  hasAccess: boolean;
  assignedDoctorId?: string;
  encryptionKeyHex: string;
  statusKyc: "VERIFIED" | "PENDING" | "REJECTED";
  familyMembers?: FamilyMember[];
}

export function calculateAge(birthDate: Date | string | null | undefined): number {
  if (!birthDate) return 0;
  const birth = new Date(birthDate);
  if (isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}
