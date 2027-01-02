export interface WeeklyAppointment {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  patientBloodType?: string;
  tanggal: string;
  jam: string;
  poli: string;
  keluhanAwal: string;
  status: string;
  triaseLevel: "MERAH" | "KUNING" | "HIJAU" | string;
  faskesName?: string;
}

export interface WeekDayColumn {
  dayName: string;
  dateStr: string;
  dateObj: Date;
  label: string;
  isToday: boolean;
}

export function formatLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function getMondayOfDate(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayOfWeek = copy.getDay(); // 0=Min, 1=Sen, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  copy.setDate(copy.getDate() + diffToMonday);
  return copy;
}

export function buildDynamicWeekDays(weekOffset: number): WeekDayColumn[] {
  const now = new Date();
  const todayIso = formatLocalIsoDate(now);
  const monday = getMondayOfDate(now);
  monday.setDate(monday.getDate() + weekOffset * 7);

  const dayNames = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  return dayNames.map((dayName, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const dateStr = formatLocalIsoDate(d);
    const isToday = dateStr === todayIso;
    const shortLabel = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    return {
      dayName,
      dateStr,
      dateObj: d,
      label: isToday ? `${shortLabel} (Hari Ini)` : shortLabel,
      isToday,
    };
  });
}

export function computeNearestWeekOffset(firstAppointmentDate: string): number | null {
  const firstDate = new Date(`${firstAppointmentDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(firstDate.getTime())) return null;
  const currentMonday = getMondayOfDate(new Date());
  const targetMonday = getMondayOfDate(firstDate);
  return Math.round(
    (targetMonday.getTime() - currentMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)
  );
}
