"use client";

import React from "react";
import type { Appointment } from "@/lib/types";

interface DpjpQueueSidebarProps {
  queue: Appointment[];
  selectedAptId: string;
  onSelect: (aptId: string) => void;
}

export function DpjpQueueSidebar({ queue, selectedAptId, onSelect }: DpjpQueueSidebarProps) {
  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
      <h2 className="text-base font-black text-slate-900">
        Pasien Selesai Triase ({queue.length})
      </h2>

      {queue.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          Tidak ada pasien yang menunggu penugasan dokter saat ini.
        </p>
      ) : (
        <div className="space-y-2">
          {queue.map((a) => (
            <button
              key={a.id}
              onClick={() => onSelect(a.id)}
              type="button"
              className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                selectedAptId === a.id
                  ? "bg-amber-50 border-amber-300 shadow-xs"
                  : "bg-slate-50 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-slate-500">{a.id}</span>
                <span
                  className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                    a.triaseLevel === "MERAH"
                      ? "bg-red-600 text-white border-red-700"
                      : a.triaseLevel === "KUNING"
                      ? "bg-amber-500 text-white border-amber-600"
                      : "bg-emerald-100 text-emerald-800 border-emerald-200"
                  }`}
                >
                  Triase: {a.triaseLevel || "BELUM"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900 mt-1">{a.pasienNama}</h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {a.triaseVitals
                  ? `TD: ${a.triaseVitals.systolic}/${a.triaseVitals.diastolic} • SpO2: ${a.triaseVitals.spo2}% • Suhu: ${a.triaseVitals.temperature}°C`
                  : "Belum ada tanda vital triase"}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
