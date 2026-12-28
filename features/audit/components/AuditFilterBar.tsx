"use client";

import React from "react";
import { IconCalendar, IconSearch } from "@/components/ui/Icons";
import { ACTION_OPTIONS } from "./audit-utils";

interface AuditFilterBarProps {
  searchInput: string;
  actionFilter: string;
  filterSeverity: "ALL" | "INFO" | "WARN";
  fromDateTime: string;
  toDateTime: string;
  hasActiveFilters: boolean;
  onSearchChange: (val: string) => void;
  onActionChange: (val: string) => void;
  onSeverityChange: (val: "ALL" | "INFO" | "WARN") => void;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
  onApplyPreset: (preset: "1H" | "TODAY" | "7D" | "CLEAR") => void;
  onReset: () => void;
}

export function AuditFilterBar({
  searchInput,
  actionFilter,
  filterSeverity,
  fromDateTime,
  toDateTime,
  hasActiveFilters,
  onSearchChange,
  onActionChange,
  onSeverityChange,
  onFromChange,
  onToChange,
  onApplyPreset,
  onReset,
}: AuditFilterBarProps) {
  return (
    <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <IconSearch
            size={15}
            className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama dokter, berkas, atau uraian kejadian..."
            aria-label="Cari notifikasi akses medis"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="pasien-audit-action" className="sr-only">
            Filter Jenis Aktivitas
          </label>
          <select
            id="pasien-audit-action"
            value={actionFilter}
            onChange={(e) => onActionChange(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4 flex items-center gap-1.5 flex-wrap lg:justify-end">
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "INFO", label: "Aktivitas Sah" },
              { id: "WARN", label: "Peringatan" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSeverityChange(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                filterSeverity === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="pasien-audit-from"
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
          >
            <IconCalendar size={12} />
            <span>Dari Tanggal &amp; Waktu</span>
          </label>
          <input
            id="pasien-audit-from"
            type="datetime-local"
            value={fromDateTime}
            onChange={(e) => onFromChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor="pasien-audit-to"
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
          >
            <IconCalendar size={12} />
            <span>Sampai Tanggal &amp; Waktu</span>
          </label>
          <input
            id="pasien-audit-to"
            type="datetime-local"
            value={toDateTime}
            min={fromDateTime || undefined}
            onChange={(e) => onToChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5 lg:justify-end">
          <button
            type="button"
            onClick={() => onApplyPreset("1H")}
            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            1 Jam
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset("TODAY")}
            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset("7D")}
            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            7 Hari
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
