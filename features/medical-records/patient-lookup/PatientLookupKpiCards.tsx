"use client";

import React from "react";
import type { DoctorPatientStats } from "./types";

export function PatientLookupKpiCards({ stats }: { stats: DoctorPatientStats }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
          Jumlah Pasien
        </span>
        <div className="flex items-baseline justify-between">
          <span className="text-3xl font-black text-slate-900 tracking-tight">
            {stats.totalPatients}
          </span>
          <span className="text-[10px] font-bold text-slate-500 px-2 py-0.5 bg-slate-100 rounded-md">
            Terdaftar
          </span>
        </div>
        <p className="text-[11px] text-slate-500 font-medium pt-1">
          Total pasien dalam basis data faskes
        </p>
      </div>

      <div className="p-5 rounded-3xl bg-white border border-blue-200 shadow-xs space-y-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
          Jumlah Antrean
        </span>
        <div className="flex items-baseline justify-between">
          <span className="text-3xl font-black text-blue-900 tracking-tight">
            {stats.totalAntrean}
          </span>
          <span className="text-[10px] font-bold text-blue-700 px-2 py-0.5 bg-blue-100 rounded-md">
            Hari Ini
          </span>
        </div>
        <p className="text-[11px] text-slate-500 font-medium pt-1">
          Pasien siap atau sedang menunggu giliran
        </p>
      </div>

      <div className="p-5 rounded-3xl bg-white border border-amber-200 shadow-xs space-y-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block">
          Belum Ditandatangani
        </span>
        <div className="flex items-baseline justify-between">
          <span className="text-3xl font-black text-amber-900 tracking-tight">
            {stats.unsignedCount}
          </span>
          <span className="text-[10px] font-bold text-amber-800 px-2 py-0.5 bg-amber-100 rounded-md">
            Menunggu TTD
          </span>
        </div>
        <p className="text-[11px] text-slate-500 font-medium pt-1">
          Kunjungan/draft yang butuh pengesahan DPJP
        </p>
      </div>

      <div className="p-5 rounded-3xl bg-white border border-emerald-200 shadow-xs space-y-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
          Sudah Ditandatangani
        </span>
        <div className="flex items-baseline justify-between">
          <span className="text-3xl font-black text-emerald-900 tracking-tight">
            {stats.signedCount}
          </span>
          <span className="text-[10px] font-bold text-emerald-800 px-2 py-0.5 bg-emerald-100 rounded-md">
            Disahkan Sah
          </span>
        </div>
        <p className="text-[11px] text-slate-500 font-medium pt-1">
          Dokumen RME berkekuatan hukum digital
        </p>
      </div>
    </div>
  );
}
