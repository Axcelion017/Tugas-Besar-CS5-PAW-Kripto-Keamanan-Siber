"use client";

import React from "react";
import { IconCalendar, IconSearch } from "@/components/ui/Icons";
import { ACTION_OPTIONS, ROLE_OPTIONS } from "./siem-utils";

export type SiemSeverityFilter = "ALL" | "INFO" | "WARN" | "CRITICAL";
export type SiemRoleFilter = "ALL" | "pasien" | "nakes" | "staf" | "admin";

interface SiemFilterControlsProps {
  searchInput: string;
  actionFilter: string;
  roleFilter: SiemRoleFilter;
  severityFilter: SiemSeverityFilter;
  fromDateTime: string;
  toDateTime: string;
  hasActiveFilters: boolean;
  isSimulating: boolean;
  onSearchChange: (val: string) => void;
  onActionChange: (val: string) => void;
  onRoleChange: (val: SiemRoleFilter) => void;
  onSeverityChange: (val: SiemSeverityFilter) => void;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
  onApplyPreset: (preset: "1H" | "TODAY" | "7D" | "CLEAR") => void;
  onResetFilters: () => void;
  onSimulateAttack: (type: "IDOR" | "HMAC" | "BREAK_GLASS") => void;
}

export function SiemFilterControls({
  searchInput,
  actionFilter,
  roleFilter,
  severityFilter,
  fromDateTime,
  toDateTime,
  hasActiveFilters,
  isSimulating,
  onSearchChange,
  onActionChange,
  onRoleChange,
  onSeverityChange,
  onFromChange,
  onToChange,
  onApplyPreset,
  onResetFilters,
  onSimulateAttack,
}: SiemFilterControlsProps) {
  return (
    <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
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
            placeholder="Cari aktor, resource (/api/...), IP, atau detail kejadian..."
            aria-label="Cari log keamanan SIEM"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <label htmlFor="siem-action-filter" className="sr-only">
            Filter Jenis Event
          </label>
          <select
            id="siem-action-filter"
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

        <div className="lg:col-span-3">
          <label htmlFor="siem-role-filter" className="sr-only">
            Filter Peran Aktor
          </label>
          <select
            id="siem-role-filter"
            value={roleFilter}
            onChange={(e) => onRoleChange(e.target.value as SiemRoleFilter)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="siem-from-datetime"
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
          >
            <IconCalendar size={12} />
            <span>Dari Tanggal &amp; Waktu</span>
          </label>
          <input
            id="siem-from-datetime"
            type="datetime-local"
            value={fromDateTime}
            onChange={(e) => onFromChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor="siem-to-datetime"
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
          >
            <IconCalendar size={12} />
            <span>Sampai Tanggal &amp; Waktu</span>
          </label>
          <input
            id="siem-to-datetime"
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
          {(fromDateTime || toDateTime) && (
            <button
              type="button"
              onClick={() => onApplyPreset("CLEAR")}
              className="px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition cursor-pointer"
            >
              Hapus Waktu
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">
            Tingkat Bahaya:
          </span>
          {(["ALL", "CRITICAL", "WARN", "INFO"] as const).map((sev) => (
            <button
              type="button"
              key={sev}
              onClick={() => onSeverityChange(sev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                severityFilter === sev
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              {sev === "ALL" ? "Semua" : sev}
            </button>
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-2.5 py-1.5 text-xs font-bold text-red-600 hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase mr-0.5">
            Simulasi Uji:
          </span>
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onSimulateAttack("IDOR")}
            className="px-3 py-1.5 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-800 rounded-xl text-xs font-bold transition cursor-pointer border border-red-200"
          >
            BOLA / IDOR
          </button>
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onSimulateAttack("HMAC")}
            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 rounded-xl text-xs font-bold transition cursor-pointer border border-amber-200"
          >
            HMAC Mismatch
          </button>
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onSimulateAttack("BREAK_GLASS")}
            className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 disabled:opacity-50 text-purple-900 rounded-xl text-xs font-bold transition cursor-pointer border border-purple-200"
          >
            Break-Glass IGD
          </button>
        </div>
      </div>
    </div>
  );
}
