// features/appointments/booking/booking-utils.ts
// Konstanta slot jam praktik, formatter status antrean, & mapper DTO booking pasien

import type { Appointment } from "@/lib/types";

export interface DbDoctorOption {
  id: string;
  name: string;
  specialty: string;
}

export interface DbFaskesOption {
  id: string;
  nama: string;
  tipe: string;
  status: "ACTIVE" | "QUARANTINED";
  doctors: DbDoctorOption[];
}

export const TIME_SLOTS = [
  { value: "08:30 WIB", label: "08:30", period: "Pagi" },
  { value: "09:00 WIB", label: "09:00", period: "Pagi" },
  { value: "10:30 WIB", label: "10:30", period: "Siang" },
  { value: "13:30 WIB", label: "13:30", period: "Sore" },
  { value: "15:00 WIB", label: "15:00", period: "Sore" },
] as const;

export function formatFaskesType(tipe: string): string {
  if (tipe === "RUMAH_SAKIT") return "Rumah Sakit";
  if (tipe === "KLINIK_PRATAMA") return "Klinik Pratama";
  if (tipe === "PUSKESMAS") return "Puskesmas";
  return tipe;
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatStatusLabel(status: string): {
  label: string;
  badgeClass: string;
  borderClass: string;
} {
  switch (status) {
    case "PENDING_ARRIVAL":
    case "WAITING":
      return {
        label: "Menunggu Kedatangan",
        badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
        borderClass: "border-l-blue-600",
      };
    case "WAITING_TRIAGE":
      return {
        label: "Antre Triase Perawat",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        borderClass: "border-l-amber-500",
      };
    case "WAITING_DOCTOR":
      return {
        label: "Menunggu Dokter DPJP",
        badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
        borderClass: "border-l-indigo-600",
      };
    case "IN_EXAMINATION":
    case "IN_PROGRESS":
      return {
        label: "Sedang Diperiksa",
        badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
        borderClass: "border-l-amber-600",
      };
    case "COMPLETED":
      return {
        label: "Pemeriksaan Selesai",
        badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
        borderClass: "border-l-emerald-600",
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        borderClass: "border-l-slate-400",
      };
  }
}

export interface RawDbAppointment {
  id: string;
  patientId: string;
  patient?: { name?: string; nik?: string };
  faskesId: string;
  faskes?: { nama?: string };
  doctorId: string;
  doctor?: { name?: string };
  poli: string;
  tanggal: Date | string;
  jam: string;
  keluhanAwal: string;
  status: string;
  consentActive?: boolean;
  consentPin?: string | null;
}

export function mapDbAppointment(
  a: RawDbAppointment,
  fallback: { patientName: string; patientNik?: string; faskesNama?: string; dokterNama?: string }
): Appointment {
  return {
    id: a.id,
    pasienId: a.patientId,
    pasienNama: a.patient?.name || fallback.patientName,
    pasienNik: a.patient?.nik || fallback.patientNik || "-",
    faskesId: a.faskesId,
    faskesNama: a.faskes?.nama || fallback.faskesNama || "Faskes Terdaftar",
    dokterId: a.doctorId,
    dokterNama: a.doctor?.name || fallback.dokterNama || "Dokter DPJP",
    poli: a.poli,
    tanggal: new Date(a.tanggal).toISOString().split("T")[0],
    jam: a.jam,
    keluhanAwal: a.keluhanAwal,
    status: (a.status as Appointment["status"]) || "PENDING_ARRIVAL",
    consentActive: Boolean(a.consentActive),
    consentPin: a.consentPin || undefined,
  };
}
