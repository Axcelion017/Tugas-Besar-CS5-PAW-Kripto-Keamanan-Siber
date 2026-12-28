"use client";

import React from "react";
import type { Faskes } from "@/lib/types";

interface AdminFaskesTableProps {
  faskesList: Faskes[];
  onToggleQuarantine: (faskes: Faskes) => void;
}

export function AdminFaskesTable({
  faskesList,
  onToggleQuarantine,
}: AdminFaskesTableProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-base font-black text-slate-900">
          Daftar Faskes Terdaftar &amp; Status Koneksi Kill-Switch
        </h2>
        <span className="text-xs text-slate-500 font-mono">
          {faskesList.length} Faskes Aktif di Jaringan
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
            <tr>
              <th className="p-4">Kode Faskes</th>
              <th className="p-4">Nama Fasilitas Kesehatan</th>
              <th className="p-4">Tipe &amp; Wilayah</th>
              <th className="p-4">Layanan Spesialis</th>
              <th className="p-4">Status Pertahanan</th>
              <th className="p-4 text-right">Tombol Darurat (Kill-Switch)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {faskesList.map((f) => {
              const isQuarantined = f.status === "QUARANTINED";

              return (
                <tr
                  key={f.id}
                  className={`hover:bg-slate-50/50 transition ${
                    isQuarantined ? "bg-red-50/40" : ""
                  }`}
                >
                  <td className="p-4 font-mono font-bold text-slate-700">{f.kodeFaskes}</td>
                  <td className="p-4">
                    <p className="font-bold text-slate-900 text-sm">{f.nama}</p>
                    <p className="text-[11px] text-slate-500">{f.alamat}</p>
                  </td>
                  <td className="p-4">
                    <span className="font-semibold text-slate-700">{f.tipe}</span>
                    <span className="block text-[11px] text-slate-500">{f.kota}</span>
                  </td>
                  <td className="p-4 text-slate-600 max-w-xs truncate">
                    {f.spesialisasiList.join(", ")}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                        isQuarantined
                          ? "bg-red-100 text-red-800 border-red-300"
                          : "bg-emerald-100 text-emerald-800 border-emerald-200"
                      }`}
                    >
                      {isQuarantined ? "TERISOLASI (QUARANTINED)" : "NORMAL (ACTIVE)"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleQuarantine(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition cursor-pointer shadow-xs ${
                        isQuarantined
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-red-600 hover:bg-red-700 text-white"
                      }`}
                    >
                      {isQuarantined ? "Pulihkan Koneksi" : "Aktifkan Karantina"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
