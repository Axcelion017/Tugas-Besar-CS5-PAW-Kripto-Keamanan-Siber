"use client";

import React from "react";
import { formatShortIndo, type CalendarAppointmentItem } from "./calendar-utils";

interface CalendarGridViewProps {
  dayAppointments: CalendarAppointmentItem[];
  onSelectAppointment: (appointmentId: string) => void;
}

export function CalendarGridView({
  dayAppointments,
  onSelectAppointment,
}: CalendarGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {dayAppointments.length === 0 ? (
        <div className="col-span-2 p-12 text-center text-slate-500 text-xs font-medium">
          Tidak ada jadwal janji temu pada tanggal ini.
        </div>
      ) : (
        dayAppointments.map((apt) => {
          const isRed = apt.triaseLevel === "MERAH";
          const isYellow = apt.triaseLevel === "KUNING";

          return (
            <div
              key={apt.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectAppointment(apt.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectAppointment(apt.id);
                }
              }}
              className={`p-5 rounded-3xl border transition-all cursor-pointer shadow-xs space-y-3 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                isRed
                  ? "bg-red-50/70 border-red-300 hover:border-red-400"
                  : isYellow
                  ? "bg-amber-50/70 border-amber-300 hover:border-amber-400"
                  : "bg-emerald-50/70 border-emerald-300 hover:border-emerald-400"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-white text-slate-900 border border-slate-200 rounded-xl font-mono font-black text-xs shadow-2xs">
                    {apt.jam}
                  </span>
                  <span className="text-[11px] font-bold text-slate-600">
                    {formatShortIndo(apt.tanggal)}
                  </span>
                </div>

                {isRed ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-600 text-white">
                    P1 • MERAH
                  </span>
                ) : isYellow ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-white">
                    P2 • KUNING
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">
                    P3 • HIJAU
                  </span>
                )}
              </div>

              <div>
                <h4 className="text-lg font-black text-slate-900">{apt.patientName}</h4>
                <p className="text-xs text-slate-600 font-mono">
                  No. RM: {apt.patientMrn} • {apt.poli}
                </p>
                <p className="text-xs text-slate-700 font-medium mt-1">
                  Keluhan: {apt.keluhanAwal}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-600 uppercase">
                  Status: {apt.status}
                </span>
                <span className="text-xs font-black text-emerald-800 hover:underline">
                  Buka Ruang Periksa →
                </span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
