"use client";

import React from "react";
import Link from "next/link";
import {
  DOCTOR_TIME_SLOTS,
  formatShortIndo,
  type CalendarAppointmentItem,
} from "./calendar-utils";

interface CalendarTimelineViewProps {
  dayAppointments: CalendarAppointmentItem[];
  selectedDate: string;
  onSelectAppointment: (appointmentId: string) => void;
}

export function CalendarTimelineView({
  dayAppointments,
  selectedDate,
  onSelectAppointment,
}: CalendarTimelineViewProps) {
  return (
    <div className="space-y-4">
      <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
        {DOCTOR_TIME_SLOTS.map((slot) => {
          const matchingApts = dayAppointments.filter((apt) => {
            const jamStr = apt.jam || "";
            return jamStr.slice(0, 2) === slot.label.slice(0, 2);
          });

          return (
            <div key={slot.label} className="flex flex-col sm:flex-row items-stretch min-h-[84px]">
              <div className="w-28 bg-slate-50 p-4 border-r border-slate-100 flex flex-col justify-start shrink-0">
                <span className="text-xs font-black font-mono text-slate-700">{slot.label}</span>
                <span className="text-[10px] text-slate-500 font-medium mt-0.5">Alokasi Sesi</span>
              </div>

              <div className="flex-1 p-3 flex flex-col gap-2.5 bg-white">
                {matchingApts.length === 0 ? (
                  <div className="h-full flex items-center text-[11px] text-slate-400 italic pl-2">
                    Slot Waktu Terbuka / Istirahat
                  </div>
                ) : (
                  matchingApts.map((apt) => {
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
                        className={`p-4 rounded-2xl border transition-all cursor-pointer shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                          isRed
                            ? "bg-red-50/80 border-red-300 hover:bg-red-100/90"
                            : isYellow
                            ? "bg-amber-50/80 border-amber-300 hover:bg-amber-100/90"
                            : "bg-emerald-50/80 border-emerald-300 hover:bg-emerald-100/90"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-black font-mono bg-white text-slate-900 border border-slate-200 shadow-2xs">
                              {apt.jam}
                            </span>
                            {selectedDate === "ALL" && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900 text-white">
                                {formatShortIndo(apt.tanggal)}
                              </span>
                            )}
                            {isRed ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-600 text-white">
                                P1 • MERAH (Gawat Darurat)
                              </span>
                            ) : isYellow ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-white">
                                P2 • KUNING (Mendesak)
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">
                                P3 • HIJAU (Non-Urgent)
                              </span>
                            )}
                            <span className="text-[10px] font-mono font-bold text-slate-600 bg-white/80 px-2 py-0.5 rounded">
                              {apt.patientMrn}
                            </span>
                          </div>

                          <div className="pt-0.5">
                            <h4 className="text-base font-black text-slate-900">{apt.patientName}</h4>
                            <p className="text-xs text-slate-600 font-medium">
                              Keluhan: &quot;{apt.keluhanAwal}&quot; • {apt.poli}
                              {apt.faskesName ? ` • ${apt.faskesName}` : ""}
                            </p>
                          </div>

                          {apt.vitals && (
                            <p className="text-[11px] font-mono text-slate-600 pt-0.5">
                              TTV: Tensi {apt.vitals.systolic}/{apt.vitals.diastolic} mmHg | Nadi{" "}
                              {apt.vitals.heartRate} bpm | SpO2 {apt.vitals.spo2}%
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            href={`/nakes/periksa/${apt.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition shadow-xs"
                          >
                            Periksa →
                          </Link>
                          <Link
                            href={`/nakes/pasien-lookup/${apt.patientId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="px-3 py-2 bg-slate-900 hover:bg-black text-white text-xs font-black uppercase tracking-wider rounded-xl transition shadow-xs"
                          >
                            RME
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
