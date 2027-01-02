// components/clinical/calendar/calendar-utils.ts
// Tipe data, slot waktu praktik, & formatter tanggal deterministik kalender dokter

export interface CalendarAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  patientBloodType?: string;
  faskesName?: string;
  tanggal: string; // YYYY-MM-DD
  jam: string;
  poli: string;
  keluhanAwal: string;
  status: string;
  triaseLevel: "MERAH" | "KUNING" | "HIJAU" | string;
  vitals?: {
    systolic?: number;
    diastolic?: number;
    heartRate?: number;
    temperature?: number;
    spo2?: number;
  } | null;
}

export const DOCTOR_TIME_SLOTS = [
  { label: "08:00 WIB", startMin: 480 },
  { label: "09:00 WIB", startMin: 540 },
  { label: "10:00 WIB", startMin: 600 },
  { label: "11:00 WIB", startMin: 660 },
  { label: "12:00 WIB", startMin: 720 },
  { label: "13:00 WIB", startMin: 780 },
  { label: "14:00 WIB", startMin: 840 },
  { label: "15:00 WIB", startMin: 900 },
  { label: "16:00 WIB", startMin: 960 },
] as const;

export function formatLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function formatShortIndo(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
