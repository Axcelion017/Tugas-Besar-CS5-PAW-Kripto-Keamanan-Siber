"use client";

import React from "react";
import Link from "next/link";
import type { Appointment } from "@/lib/types";

interface AdmissionQueueTableProps {
  appointments: Appointment[];
  checkingInId: string | null;
  onCheckIn: (aptId: string) => void;
}

export function AdmissionQueueTable({
  appointments,
  checkingInId,
  onCheckIn,
}: AdmissionQueueTableProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Daftar Kedatangan Pasien Hari Ini (Check-in Admisi)
          </h2>
          <p className="text-xs text-slate-500">
            Validasi pasien saat tiba di lobi faskes sebelum masuk ke tahap pemeriksaan fisik awal
            perawat.
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-slate-500">
          {appointments.length} Total Antrean Terdaftar
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
            <tr>
              <th className="p-4">No. Antrean</th>
              <th className="p-4">Nama Pasien</th>
              <th className="p-4">NIK (Kependudukan)</th>
              <th className="p-4">Poli Tujuan</th>
              <th className="p-4">Waktu Jadwal</th>
              <th className="p-4">Status Alur</th>
              <th className="p-4 text-right">Aksi Admisi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.map((a) => {
              const isPendingArrival = a.status === "PENDING_ARRIVAL" || a.status === "WAITING";
              const isTriaseReady = a.status === "WAITING_TRIAGE";
              const isWaitingDpjp = a.status === "WAITING_DOCTOR";

              return (
                <tr key={a.id} className="hover:bg-slate-50/50 transition">
                  <td className="p-4 font-mono font-bold text-slate-900">{a.id}</td>
                  <td className="p-4 font-bold text-slate-900 text-sm">{a.pasienNama}</td>
                  <td className="p-4 font-mono text-slate-600">{a.pasienNik}</td>
                  <td className="p-4 font-semibold text-slate-700">{a.poli}</td>
                  <td className="p-4 text-slate-500">{a.jam}</td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                        isPendingArrival
                          ? "bg-slate-100 text-slate-700 border-slate-300"
                          : isTriaseReady
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : isWaitingDpjp
                          ? "bg-purple-100 text-purple-800 border-purple-200"
                          : a.status === "IN_EXAMINATION" || a.status === "IN_PROGRESS"
                          ? "bg-blue-100 text-blue-800 border-blue-200"
                          : "bg-emerald-100 text-emerald-800 border-emerald-200"
                      }`}
                    >
                      {a.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {isPendingArrival ? (
                      <button
                        type="button"
                        disabled={checkingInId === a.id}
                        onClick={() => onCheckIn(a.id)}
                        className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white rounded-lg text-xs font-bold uppercase transition cursor-pointer"
                      >
                        {checkingInId === a.id ? "Memproses..." : "Check-in Pasien"}
                      </button>
                    ) : isTriaseReady ? (
                      <Link
                        href={`/staf/triase?aptId=${encodeURIComponent(a.id)}`}
                        className="inline-block px-3.5 py-1.5 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-bold uppercase transition"
                      >
                        Mulai Triase →
                      </Link>
                    ) : isWaitingDpjp ? (
                      <Link
                        href={`/staf/assign-dpjp?aptId=${encodeURIComponent(a.id)}`}
                        className="inline-block px-3.5 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold uppercase transition"
                      >
                        Assign DPJP →
                      </Link>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-semibold italic">
                        {a.status === "COMPLETED" ? "Selesai Diperiksa" : "Di Ruang Dokter"}
                      </span>
                    )}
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
