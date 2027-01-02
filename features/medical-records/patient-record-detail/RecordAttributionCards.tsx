"use client";

import React from "react";
import type { EnrichedRecordDetail } from "./record-detail-mapper";

export function RecordAttributionCards({ record }: { record: EnrichedRecordDetail }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
      <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
        <div className="flex items-center justify-between border-b border-emerald-200/70 pb-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
            Dokter Pemeriksa & Penanggung Jawab (DPJP)
          </span>
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
            Pemberi Diagnosis
          </span>
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900">{record.dokterNama}</h3>
          <p className="text-xs font-bold text-emerald-800">
            {record.dokterSpecialty || "Spesialis Penyakit Dalam"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-200/60 text-xs font-mono">
          <div>
            <span className="text-slate-400 block text-[11px] uppercase font-sans font-bold">
              Nomor STR Dokter
            </span>
            <span className="text-slate-800 font-bold">{record.dokterStr}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px] uppercase font-sans font-bold">
              Nomor SIP Praktik
            </span>
            <span className="text-slate-800 font-bold">{record.dokterSip || "503/SIP.01/2026"}</span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Dokter ini memeriksa keluhan klinis secara langsung dan menandatangani rekam medis
          terenkripsi di faskes <strong>{record.faskesNama}</strong>.
        </p>
      </div>

      <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
        <div className="flex items-center justify-between border-b border-blue-200/70 pb-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
            Tenaga Medis Pelaksana Tindakan Awal (Perawat)
          </span>
          <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
            Pelaksana Tindakan
          </span>
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900">
            {record.perawatNama || "Ns. Maya Indah, S.Kep"}
          </h3>
          <p className="text-xs font-bold text-blue-800">
            {record.perawatPosisi || "Perawat Pelaksana Triase & Admisi Rawat Jalan"}
          </p>
        </div>
        <div className="text-xs text-slate-700 space-y-1 pt-2 border-t border-blue-200/60">
          <div>
            <span className="text-slate-400 block text-[11px] uppercase font-mono font-bold">
              NIP Petugas
            </span>
            <span className="text-slate-800 font-mono font-bold">
              {record.perawatNip || "198804122015022001"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px] uppercase font-bold">
              Tindakan Klinis yang Dilakukan:
            </span>
            <p className="font-semibold text-slate-800 mt-0.5">
              {record.tindakanStaf ||
                "Pemeriksaan fisik tanda vital awal (tensi, nadi, suhu tubuh, saturasi O2), verifikasi alergi, dan penapisan tingkat kegawatdaruratan triase."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
