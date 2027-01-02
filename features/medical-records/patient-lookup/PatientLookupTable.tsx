"use client";

import React from "react";
import type { DoctorPatientItem, DoctorPatientStats } from "./types";

interface PatientLookupTableProps {
  isLoading: boolean;
  totalPatients: number;
  stats: DoctorPatientStats;
  filteredPatients: DoctorPatientItem[];
  priorityCounts: { MERAH: number; KUNING: number; HIJAU: number };
  searchQuery: string;
  statusFilter: "ALL" | "UNSIGNED" | "SIGNED" | "IN_QUEUE";
  priorityFilter: "ALL" | "MERAH" | "KUNING" | "HIJAU";
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (f: "ALL" | "UNSIGNED" | "SIGNED" | "IN_QUEUE") => void;
  onPriorityFilterChange: (f: "ALL" | "MERAH" | "KUNING" | "HIJAU") => void;
  onSelectPatient: (patientId: string) => void;
}

export function PatientLookupTable({
  isLoading,
  totalPatients,
  stats,
  filteredPatients,
  priorityCounts,
  searchQuery,
  statusFilter,
  priorityFilter,
  onSearchChange,
  onStatusFilterChange,
  onPriorityFilterChange,
  onSelectPatient,
}: PatientLookupTableProps) {
  return (
    <>
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-2 bg-slate-50 px-3.5 py-2 rounded-2xl border border-slate-200">
            <span className="text-xs font-black text-slate-500 font-mono uppercase">CARI</span>
            <input
              type="text"
              aria-label="Cari pasien berdasarkan nama, NIK, nomor rekam medis, atau diagnosis"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari berdasarkan nama pasien, NIK, No. RM, atau keluhan/penyakit..."
              className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold px-1 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => onStatusFilterChange("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua ({totalPatients})
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange("UNSIGNED")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === "UNSIGNED"
                  ? "bg-amber-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Menunggu TTD ({stats.unsignedCount})
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange("SIGNED")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === "SIGNED"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Sudah TTD ({stats.signedCount})
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange("IN_QUEUE")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === "IN_QUEUE"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Dalam Antrean ({stats.totalAntrean})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Skala Prioritas:
            </span>
            <button
              type="button"
              onClick={() => onPriorityFilterChange("ALL")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                priorityFilter === "ALL"
                  ? "bg-slate-800 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua Prioritas
            </button>
            <button
              type="button"
              onClick={() => onPriorityFilterChange("MERAH")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer border ${
                priorityFilter === "MERAH"
                  ? "bg-red-600 text-white border-red-600 shadow-2xs"
                  : "bg-red-50 text-red-800 border-red-200 hover:bg-red-100"
              }`}
            >
              P1 • MERAH ({priorityCounts.MERAH})
            </button>
            <button
              type="button"
              onClick={() => onPriorityFilterChange("KUNING")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer border ${
                priorityFilter === "KUNING"
                  ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
              }`}
            >
              P2 • KUNING ({priorityCounts.KUNING})
            </button>
            <button
              type="button"
              onClick={() => onPriorityFilterChange("HIJAU")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer border ${
                priorityFilter === "HIJAU"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              P3 • HIJAU ({priorityCounts.HIJAU})
            </button>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Urutan otomatis: P1 Kritis → P2 Mendesak → P3 Stabil
          </span>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-x-auto">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-slate-500">
              Memuat daftar pasien dan status dokumen...
            </p>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs font-medium">
            Tidak ditemukan pasien yang sesuai dengan kata kunci atau filter yang dipilih.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-5">Pasien & No. RM</th>
                <th className="py-3.5 px-4">NIK</th>
                <th className="py-3.5 px-4">Skala Prioritas</th>
                <th className="py-3.5 px-4">Gender & Gol</th>
                <th className="py-3.5 px-4">Kunjungan Terakhir</th>
                <th className="py-3.5 px-4">Status Dokumen</th>
                <th className="py-3.5 px-4">Antrean</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {filteredPatients.map((p) => {
                const maskedNik = `${p.nik.slice(0, 6)}******${p.nik.slice(-4)}`;
                const triase = p.triaseLevel || "HIJAU";

                return (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    onClick={() => onSelectPatient(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectPatient(p.id);
                      }
                    }}
                    className="hover:bg-slate-50/90 focus:bg-emerald-50/50 focus:outline-none transition-colors cursor-pointer group"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center font-black text-sm shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition">
                          {p.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-black text-slate-900 group-hover:text-emerald-700 transition">
                            {p.name}
                          </p>
                          <span className="text-[10px] font-mono text-slate-500">{p.mrn}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-600">{maskedNik}</td>
                    <td className="py-4 px-4">
                      {triase === "MERAH" ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping motion-reduce:animate-none" />
                          P1 • MERAH
                        </span>
                      ) : triase === "KUNING" ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-white shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-100" />
                          P2 • KUNING
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-100" />
                          P3 • HIJAU
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                      <span>{p.gender === "L" ? "Laki-laki" : "Perempuan"}</span>
                      <span className="text-slate-400 mx-1">•</span>
                      <strong className="text-slate-900">{p.bloodType}</strong>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-slate-900 whitespace-nowrap">
                        {p.latestVisitDate}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                        {p.latestDiagnosis}
                      </p>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {p.documentStatus === "SIGNED" ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Sudah TTD
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                          Menunggu TTD
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {p.queueStatus === "IN_QUEUE" ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-200">
                          Antre
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600">
                          Selesai
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <span className="px-3.5 py-1.5 bg-slate-900 group-hover:bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-2xs inline-flex items-center gap-1">
                        <span>Buka RME</span>
                        <span>→</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
