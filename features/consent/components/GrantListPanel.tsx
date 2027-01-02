"use client";

import React from "react";
import { IconBuilding, IconSearch, IconStethoscope } from "@/components/ui/Icons";
import type { GrantRow } from "./consent-types";

interface GrantListPanelProps {
  totalGrants: number;
  filteredGrants: GrantRow[];
  isLoading: boolean;
  isSubmitting: boolean;
  searchQuery: string;
  statusFilter: "ALL" | "ACTIVE" | "REVOKED";
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (f: "ALL" | "ACTIVE" | "REVOKED") => void;
  onExtend: (grantId: string, entityNama: string) => void;
  onRevoke: (grantId: string, entityNama: string) => void;
  onRequestDelete: (grantId: string) => void;
}

export function GrantListPanel({
  totalGrants,
  filteredGrants,
  isLoading,
  isSubmitting,
  searchQuery,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
  onExtend,
  onRevoke,
  onRequestDelete,
}: GrantListPanelProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-black text-slate-900">
            Daftar Izin Akses &amp; Riwayat Pencabutan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Menampilkan {filteredGrants.length} dari {totalGrants} catatan izin.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <IconSearch
              size={14}
              className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari dokter atau faskes..."
              aria-label="Cari dokter atau faskes pada daftar izin"
              className="w-full sm:w-56 pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "ACTIVE", label: "Aktif" },
                { id: "REVOKED", label: "Dicabut" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {isLoading ? (
          <div className="p-10 text-center text-xs font-medium text-slate-500">
            Memuat data izin akses dari PostgreSQL...
          </div>
        ) : filteredGrants.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-bold text-slate-700">Tidak ada data izin akses</p>
            <p className="text-xs text-slate-500">
              {totalGrants === 0
                ? "Anda memegang kendali penuh — belum ada pihak luar yang memiliki akses ke RME Anda."
                : "Ubah filter status atau kata kunci pencarian untuk melihat riwayat lainnya."}
            </p>
          </div>
        ) : (
          filteredGrants.map((g) => {
            const statusBadge = g.isRevoked
              ? { label: "Dicabut", cls: "bg-red-50 text-red-800 border-red-200" }
              : g.isExpired
              ? { label: "Kedaluwarsa", cls: "bg-amber-50 text-amber-800 border-amber-200" }
              : { label: "Aktif", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };

            return (
              <div
                key={g.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      g.entityType === "DOKTER"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-blue-50 border-blue-200 text-blue-700"
                    }`}
                  >
                    {g.entityType === "DOKTER" ? (
                      <IconStethoscope size={18} />
                    ) : (
                      <IconBuilding size={18} />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-slate-900 truncate">{g.entityNama}</h4>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {g.entityType === "DOKTER" ? "Dokter" : "Faskes"}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        Cakupan: <strong className="text-slate-800">{g.scope}</strong>
                      </span>
                      <span>
                        Berlaku s.d.{" "}
                        <strong className="font-mono text-slate-800">{g.validUntilFormatted}</strong>
                      </span>
                      <span className="text-slate-400 font-mono text-[11px]">{g.id}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap lg:justify-end shrink-0">
                  {!g.isRevoked && !g.isExpired ? (
                    <>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onExtend(g.id, g.entityNama)}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        +48 Jam
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onRevoke(g.id, g.entityNama)}
                        className="px-3.5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
                      >
                        Cabut Akses
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onExtend(g.id, g.entityNama)}
                      className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-800 rounded-xl text-xs font-bold border border-emerald-200 transition cursor-pointer"
                    >
                      Aktifkan Kembali
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onRequestDelete(g.id)}
                    className="px-3 py-2 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-600 rounded-xl text-xs font-bold border border-slate-200 transition cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
