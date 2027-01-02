"use client";

import React from "react";
import type { PublicSigningKeyDTO } from "@/lib/actions/keys";

interface Ed25519KeyRegistryTableProps {
  publicKeys: PublicSigningKeyDTO[];
}

export function Ed25519KeyRegistryTable({ publicKeys }: Ed25519KeyRegistryTableProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Registri Kunci Publik Tanda Tangan Digital Dokter (Ed25519 / e-KYD)
          </h2>
          <p className="text-xs text-slate-500">
            Audit fingerprint SHA-256 kunci publik yang terikat pada lisensi STR/SIP dokter aktif.
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-slate-600">
          {publicKeys.length} Kunci Terdaftar
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
            <tr>
              <th className="p-4">Dokter &amp; STR</th>
              <th className="p-4">ID Kunci &amp; Versi</th>
              <th className="p-4">SHA-256 Fingerprint</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Dokumen Ditandatangani</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {publicKeys.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  Belum ada kunci publik Ed25519 terdaftar di registri.
                </td>
              </tr>
            ) : (
              publicKeys.map((k) => (
                <tr key={k.id} className="hover:bg-slate-50/50">
                  <td className="p-4">
                    <p className="font-bold text-slate-900">{k.doctorName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{k.doctorStrNumber}</p>
                  </td>
                  <td className="p-4 font-mono text-slate-700">
                    {k.id} <span className="text-slate-400">(v{k.version})</span>
                  </td>
                  <td className="p-4 font-mono text-[11px] text-slate-700">{k.fingerprintShort}</td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                        k.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                          : k.status === "ROTATED"
                          ? "bg-blue-100 text-blue-800 border-blue-200"
                          : "bg-red-100 text-red-800 border-red-200"
                      }`}
                    >
                      {k.status}
                    </span>
                  </td>
                  <td className="p-4 text-right font-semibold text-slate-700">
                    {k.signedRecordsCount} RME / {k.signedReferralsCount} Rujukan
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
