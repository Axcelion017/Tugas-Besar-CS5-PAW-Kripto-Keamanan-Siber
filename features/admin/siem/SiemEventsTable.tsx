"use client";

import React from "react";
import type { SecurityAuditLog } from "@/lib/types";
import { PAGE_SIZE } from "./siem-utils";

interface SiemEventsTableProps {
  logs: SecurityAuditLog[];
  isLoading: boolean;
  pagination: {
    page: number;
    pageSize: number;
    totalFiltered: number;
    totalPages: number;
  };
  pageInput: string;
  onPageInputChange: (val: string) => void;
  onCommitPageJump: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
}

export function SiemEventsTable({
  logs,
  isLoading,
  pagination,
  pageInput,
  onPageInputChange,
  onCommitPageJump,
  onPrevPage,
  onNextPage,
}: SiemEventsTableProps) {
  const startIdx =
    pagination.totalFiltered === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endIdx = Math.min(pagination.page * pagination.pageSize, pagination.totalFiltered);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-slate-900">Security Event Audit Stream</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Menampilkan{" "}
            <strong className="text-slate-800">
              {startIdx}–{endIdx}
            </strong>{" "}
            dari <strong className="text-slate-800">{pagination.totalFiltered}</strong> event cocok
            (maks. {PAGE_SIZE} baris/halaman).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start">
          <span className="w-2 h-2 rounded-full bg-emerald-600" />
          Gateway Sensor Online
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
            <tr>
              <th className="p-4">Waktu</th>
              <th className="p-4">Action Event</th>
              <th className="p-4">Aktor Pengakses</th>
              <th className="p-4">Resource Target</th>
              <th className="p-4">IP &amp; User Agent</th>
              <th className="p-4">Tingkat</th>
              <th className="p-4">Detail Kejadian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-10 text-center font-sans text-xs text-slate-500">
                  Memuat maksimal 10 log keamanan terbaru dari PostgreSQL...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center font-sans space-y-1">
                  <p className="text-sm font-bold text-slate-700">
                    Tidak ada log keamanan yang cocok
                  </p>
                  <p className="text-xs text-slate-500">
                    Coba ubah kata kunci pencarian atau reset filter tingkat bahaya / jenis event.
                  </p>
                </td>
              </tr>
            ) : (
              logs.map((item) => {
                const isCrit = item.severity === "CRITICAL";
                const isWarn = item.severity === "WARN";

                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50/70 transition ${
                      isCrit ? "bg-red-50/40 text-red-950" : ""
                    }`}
                  >
                    <td className="p-4 text-slate-600 whitespace-nowrap text-[11px]">
                      {item.timestamp}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          isCrit
                            ? "bg-red-100 text-red-900 border border-red-200"
                            : isWarn
                            ? "bg-amber-100 text-amber-900 border border-amber-200"
                            : "bg-slate-100 text-slate-800 border border-slate-200"
                        }`}
                      >
                        {item.action}
                      </span>
                    </td>
                    <td className="p-4 font-sans font-bold text-slate-900 whitespace-nowrap">
                      {item.actorName}{" "}
                      <span className="text-[11px] font-semibold text-slate-500">
                        ({item.actorRole})
                      </span>
                    </td>
                    <td
                      className="p-4 text-slate-700 text-[11px] max-w-[200px] truncate"
                      title={item.targetResource}
                    >
                      {item.targetResource}
                    </td>
                    <td
                      className="p-4 text-slate-500 text-[11px] max-w-[200px] truncate"
                      title={`${item.ipAddress} • ${item.userAgent}`}
                    >
                      {item.ipAddress} • {item.userAgent}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${
                          isCrit
                            ? "bg-red-600 text-white"
                            : isWarn
                            ? "bg-amber-500 text-white"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {item.severity}
                      </span>
                    </td>
                    <td className="p-4 font-sans text-xs text-slate-800 max-w-md leading-relaxed">
                      {item.detail}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCommitPageJump();
          }}
          className="flex items-center gap-2 text-xs font-semibold text-slate-600"
        >
          <label htmlFor="siem-page-jump">Halaman</label>
          <input
            id="siem-page-jump"
            type="text"
            inputMode="numeric"
            value={pageInput}
            disabled={isLoading || pagination.totalPages <= 1}
            onChange={(e) => onPageInputChange(e.target.value.replace(/\D/g, ""))}
            onBlur={onCommitPageJump}
            aria-label={`Masukkan nomor halaman antara 1 sampai ${pagination.totalPages}`}
            className="w-14 px-2 py-1.5 text-center rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-slate-400 focus:outline-none disabled:opacity-50"
          />
          <span>
            dari <strong className="text-slate-900">{pagination.totalPages}</strong>
          </span>
        </form>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading || pagination.page <= 1}
            onClick={onPrevPage}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            ← Sebelumnya
          </button>
          <button
            type="button"
            disabled={isLoading || pagination.page >= pagination.totalPages}
            onClick={onNextPage}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
}
