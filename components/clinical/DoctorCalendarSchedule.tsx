"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatLocalIsoDate,
  formatShortIndo,
  type CalendarAppointmentItem,
} from "./calendar/calendar-utils";
import { CalendarTimelineView } from "./calendar/CalendarTimelineView";
import { CalendarGridView } from "./calendar/CalendarGridView";

export type { CalendarAppointmentItem } from "./calendar/calendar-utils";

interface DoctorCalendarScheduleProps {
  appointments: CalendarAppointmentItem[];
  doctorId?: string;
}

export function DoctorCalendarSchedule({ appointments }: DoctorCalendarScheduleProps) {
  const router = useRouter();
  const todayIso = formatLocalIsoDate(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowIso = formatLocalIsoDate(tomorrowDate);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<"TIMELINE" | "GRID">("TIMELINE");

  const dayAppointments =
    selectedDate === "ALL"
      ? appointments
      : appointments.filter(
          (apt) => apt.tanggal === selectedDate || apt.tanggal.startsWith(selectedDate)
        );

  const handleOpenExam = (appointmentId: string) => {
    router.push(`/nakes/periksa/${appointmentId}`);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden space-y-6 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Jadwal Praktik Dokter Poliklinik
            </span>
            <span className="text-xs font-mono text-slate-500">
              {dayAppointments.length} Pasien Terjadwal
              {selectedDate === todayIso
                ? ` • ${formatShortIndo(todayIso)}`
                : selectedDate === "ALL"
                ? " • Semua Tanggal"
                : ` • ${formatShortIndo(selectedDate)}`}
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight mt-1">
            Kalender Jadwal Pelayanan & Alokasi Waktu
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Sinkron 100% dengan{" "}
            <Link href="/nakes/jadwal" className="text-emerald-700 font-bold hover:underline">
              Jadwal Praktik Mingguan →
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1 text-xs">
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                selectedDate === todayIso
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {formatShortIndo(todayIso)} (Hari Ini)
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(tomorrowIso)}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                selectedDate === tomorrowIso
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {formatShortIndo(tomorrowIso)} (Besok)
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate("ALL")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                selectedDate === "ALL"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Semua ({appointments.length})
            </button>
            <input
              type="date"
              aria-label="Pilih tanggal jadwal dokter"
              value={selectedDate === "ALL" ? "" : selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || "ALL")}
              className="ml-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs"
            />
          </div>

          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("TIMELINE")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                viewMode === "TIMELINE"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Garis Waktu
            </button>
            <button
              type="button"
              onClick={() => setViewMode("GRID")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                viewMode === "GRID"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Daftar Blok
            </button>
          </div>
        </div>
      </div>

      {dayAppointments.length === 0 && appointments.length > 0 && selectedDate !== "ALL" && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <p className="text-blue-900 font-semibold">
            Tidak ada jadwal pada {formatShortIndo(selectedDate)}, namun terdapat{" "}
            <strong>{appointments.length} jadwal</strong> pada tanggal lain di PostgreSQL.
          </p>
          <button
            type="button"
            onClick={() => setSelectedDate("ALL")}
            className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-black uppercase text-[11px] cursor-pointer shrink-0"
          >
            Tampilkan Semua Jadwal ({appointments.length})
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-xs bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100">
        <span className="font-bold text-slate-600 uppercase text-[10px]">
          Legenda Skala Prioritas:
        </span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
          <span className="font-bold text-red-900 text-[11px]">
            P1 • MERAH (Gawat Darurat / 10-15 Mnt)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="font-bold text-amber-900 text-[11px]">
            P2 • KUNING (Mendesak / 30-45 Mnt)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
          <span className="font-bold text-emerald-900 text-[11px]">
            P3 • HIJAU (Non-Urgent / Rawat Jalan)
          </span>
        </div>
      </div>

      {viewMode === "TIMELINE" ? (
        <CalendarTimelineView
          dayAppointments={dayAppointments}
          selectedDate={selectedDate}
          onSelectAppointment={handleOpenExam}
        />
      ) : (
        <CalendarGridView
          dayAppointments={dayAppointments}
          onSelectAppointment={handleOpenExam}
        />
      )}
    </div>
  );
}
