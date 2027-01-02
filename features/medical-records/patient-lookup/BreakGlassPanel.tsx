"use client";

import React from "react";
import Link from "next/link";
import type { Patient } from "@/lib/types";

interface BreakGlassPanelProps {
  showManualNikSearch: boolean;
  nikSearch: string;
  hasSearched: boolean;
  accessDenied: boolean;
  searchResult: Patient | null;
  showBreakGlassModal: boolean;
  breakGlassReason: string;
  onCloseManualSearch: () => void;
  onNikSearchChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onOpenBreakGlassModal: () => void;
  onCloseBreakGlassModal: () => void;
  onBreakGlassReasonChange: (val: string) => void;
  onExecuteBreakGlass: () => void;
}

export function BreakGlassPanel({
  showManualNikSearch,
  nikSearch,
  hasSearched,
  accessDenied,
  searchResult,
  showBreakGlassModal,
  breakGlassReason,
  onCloseManualSearch,
  onNikSearchChange,
  onSearchSubmit,
  onOpenBreakGlassModal,
  onCloseBreakGlassModal,
  onBreakGlassReasonChange,
  onExecuteBreakGlass,
}: BreakGlassPanelProps) {
  return (
    <>
      {showManualNikSearch && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-black text-slate-900">
                Pencarian Pasien Nasional via NIK & Break-Glass IGD
              </h3>
              <p className="text-xs text-slate-500">
                Cari data pasien di luar daftar lokal atau aktifkan protokol darurat IGD jika pasien tidak sadarkan diri.
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseManualSearch}
              className="text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              Tutup
            </button>
          </div>

          <form onSubmit={onSearchSubmit} className="space-y-3 max-w-2xl">
            <div className="flex gap-2">
              <input
                type="text"
                required
                aria-label="Masukkan NIK 16 digit pasien"
                value={nikSearch}
                onChange={(e) => onNikSearchChange(e.target.value)}
                placeholder="Masukkan NIK 16 digit pasien (contoh: 3171012304800001)..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer"
              >
                Cari & Validasi
              </button>
            </div>
          </form>

          {hasSearched && (
            <div className="pt-2">
              {accessDenied && (
                <div className="p-6 rounded-2xl bg-red-50 border border-red-300 text-red-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-sm text-red-700">
                        Akses Ditolak: BOLA / Zero-Trust Defense
                      </h4>
                      <p className="text-xs text-red-800">
                        Dokter belum memiliki tiket consent aktif dari pasien dengan NIK tersebut.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenBreakGlassModal}
                      className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-black uppercase tracking-wider"
                    >
                      Aktivasi Break-Glass IGD
                    </button>
                  </div>
                </div>
              )}

              {!accessDenied && searchResult && (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-700">
                      Pasien Ditemukan (Akses Sah)
                    </span>
                    <h4 className="text-lg font-black text-slate-900">{searchResult.name}</h4>
                    <p className="text-xs text-slate-500 font-mono">
                      NIK: {searchResult.nik} • No. RM: {searchResult.mrn}
                    </p>
                  </div>
                  <Link
                    href={`/nakes/pasien-lookup/${searchResult.id}`}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider"
                  >
                    Buka Rekam Medis →
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showBreakGlassModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full space-y-4 border-2 border-red-500">
            <div className="border-b border-red-100 pb-3">
              <span className="text-[10px] font-black uppercase text-red-600 tracking-wider">
                Protokol Gawat Darurat (Break-Glass Protocol)
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-0.5">
                Konfirmasi Buka Akses Pasien Tanpa Izin
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Fitur ini dirancang sesuai standar internasional <strong>ISO 27799 / HIPAA</strong>{" "}
              untuk menyelamatkan nyawa pasien koma/syok di IGD. Setiap aktivasi Break-Glass
              dilaporkan ke Admin Kemenkes dan diaudit forensik.
            </p>

            <div className="space-y-2">
              <label
                htmlFor="break-glass-reason"
                className="block text-xs font-bold text-slate-700 uppercase"
              >
                Pilih Indikasi Medis Gawat Darurat *
              </label>
              <select
                id="break-glass-reason"
                value={breakGlassReason}
                onChange={(e) => onBreakGlassReasonChange(e.target.value)}
                className="w-full px-4 py-2.5 border rounded-xl text-xs bg-white font-semibold"
              >
                <option value="Pasien Tidak Sadarkan Diri / Koma di IGD">
                  Pasien Tidak Sadarkan Diri / Koma di IGD
                </option>
                <option value="Syok Anafilaktik / Henti Jantung Akut">
                  Syok Anafilaktik / Henti Jantung Akut
                </option>
                <option value="Trauma Ganda / Kecelakaan Lalu Lintas Kritis">
                  Trauma Ganda / Kecelakaan Lalu Lintas Kritis
                </option>
                <option value="Kegawatdaruratan Kebidanan / Perdarahan Masif">
                  Kegawatdaruratan Kebidanan / Perdarahan Masif
                </option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={onCloseBreakGlassModal}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onExecuteBreakGlass}
                className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-xl uppercase tracking-wider shadow-md"
              >
                Sahkan & Buka Rekam Medis Darurat
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
