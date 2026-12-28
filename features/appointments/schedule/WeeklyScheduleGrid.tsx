"use client";

import React from "react";
import type { WeekDayColumn, WeeklyAppointment } from "./weekly-schedule-utils";

interface WeeklyScheduleGridProps {
  doctorName: string;
  weekStartLabel: string;
  weekEndLabel: string;
  weekAppointmentsCount: number;
  weekDays: WeekDayColumn[];
  appointments: WeeklyAppointment[];
  isLoading: boolean;
  onOpenExam: (appointmentId: string) => void;
}

export function WeeklyScheduleGrid({
  doctorName,
  weekStartLabel,
  weekEndLabel,
  weekAppointmentsCount,
  weekDays,
  appointments,
  isLoading,
  onOpenExam,
}: WeeklyScheduleGridProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-xs text-slate-800 uppercase tracking-wider">
          Linimasa Praktik Mingguan ({doctorName})
        </span>
        <span className="text-[11px] font-mono font-bold text-slate-600">
          Pekan: {weekStartLabel} – {weekEndLabel} ({weekAppointmentsCount} Pasien)
        </span>
      </div>

      {isLoading ? (
        <div className="p-16 text-center">
          <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">
            Memuat jadwal praktik dokter dari PostgreSQL...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-100 min-h-[500px]">
          {weekDays.map((day) => {
            const dayApts = appointments.filter(
              (a) => a.tanggal === day.dateStr || a.tanggal.startsWith(day.dateStr)
            );

            return (
              <div
                key={day.dateStr}
                className={`flex flex-col ${day.isToday ? "bg-emerald-50/20" : "bg-white"}`}
              >
                <div
                  className={`p-3 text-center border-b ${
                    day.isToday
                      ? "bg-emerald-600 text-white font-black"
                      : "bg-slate-50 text-slate-700 font-bold border-slate-100"
                  }`}
                >
                  <p className="text-xs uppercase">{day.dayName}</p>
                  <span className="text-[10px] opacity-90">{day.label}</span>
                </div>

                <div className="p-2 space-y-2.5 flex-1">
                  {dayApts.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[10px] text-slate-400 italic py-8">
                      Tidak ada jadwal
                    </div>
                  ) : (
                    dayApts.map((apt) => {
                      const isRed = apt.triaseLevel === "MERAH";
                      const isYellow = apt.triaseLevel === "KUNING";

                      return (
                        <div
                          key={apt.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenExam(apt.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onOpenExam(apt.id);
                            }
                          }}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer shadow-2xs space-y-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                            isRed
                              ? "bg-red-50/90 border-red-300 hover:border-red-500"
                              : isYellow
                              ? "bg-amber-50/90 border-amber-300 hover:border-amber-500"
                              : "bg-emerald-50/90 border-emerald-300 hover:border-emerald-500"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-black font-mono text-slate-900 shadow-2xs">
                              {apt.jam}
                            </span>
                            {isRed ? (
                              <span className="w-2 h-2 rounded-full bg-red-600" />
                            ) : isYellow ? (
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            )}
                          </div>

                          <div>
                            <p className="font-black text-slate-900 text-xs truncate">
                              {apt.patientName}
                            </p>
                            <span className="text-[11px] font-mono text-slate-500 block">
                              {apt.patientMrn}
                            </span>
                          </div>

                          <span className="inline-block text-[11px] font-bold text-slate-700 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200 truncate max-w-full">
                            {apt.faskesName || "RSUP Dr. Sardjito"}
                          </span>

                          <p className="text-[10px] text-slate-600 line-clamp-2">
                            {apt.keluhanAwal}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
