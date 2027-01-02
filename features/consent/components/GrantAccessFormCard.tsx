"use client";

import React from "react";
import { IconBuilding, IconStethoscope } from "@/components/ui/Icons";
import {
  DURATION_OPTIONS,
  type DbDoctorOption,
  type DbFaskesOption,
} from "./consent-types";

interface GrantAccessFormCardProps {
  targetType: "DOKTER" | "FASKES";
  selectedEntityId: string;
  validDays: number;
  doctors: DbDoctorOption[];
  faskesList: DbFaskesOption[];
  isLoading: boolean;
  isSubmitting: boolean;
  onSwitchTargetType: (nextType: "DOKTER" | "FASKES") => void;
  onSelectEntity: (id: string) => void;
  onSelectDays: (days: number) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function GrantAccessFormCard({
  targetType,
  selectedEntityId,
  validDays,
  doctors,
  faskesList,
  isLoading,
  isSubmitting,
  onSwitchTargetType,
  onSelectEntity,
  onSelectDays,
  onSubmit,
}: GrantAccessFormCardProps) {
  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Berikan Izin Akses Baru (Perpindahan Faskes / Rujukan)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Bagikan riwayat RME terenkripsi ke dokter atau rumah sakit tujuan tanpa berkas fisik.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => onSwitchTargetType("DOKTER")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              targetType === "DOKTER"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconStethoscope size={14} />
            <span>Dokter</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTargetType("FASKES")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              targetType === "FASKES"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconBuilding size={14} />
            <span>Faskes</span>
          </button>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6">
            <label htmlFor="consent-entity" className="block text-xs font-bold text-slate-700 mb-1.5">
              {targetType === "DOKTER"
                ? "Pilih Dokter Spesialis Tujuan"
                : "Pilih Fasilitas Kesehatan Tujuan"}
            </label>
            <select
              id="consent-entity"
              value={selectedEntityId}
              onChange={(e) => onSelectEntity(e.target.value)}
              disabled={isLoading || isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:opacity-60"
            >
              {targetType === "DOKTER"
                ? doctors.map((d) => (
                    <option key={d.id} value={d.id} disabled={d.faskesStatus === "QUARANTINED"}>
                      {d.name} — {d.specialty} ({d.faskesNama})
                      {d.faskesStatus === "QUARANTINED" ? " [KARANTINA]" : ""}
                    </option>
                  ))
                : faskesList.map((f) => (
                    <option key={f.id} value={f.id} disabled={f.status === "QUARANTINED"}>
                      {f.nama} ({f.tipe} — {f.kota})
                      {f.status === "QUARANTINED" ? " [KARANTINA]" : ""}
                    </option>
                  ))}
            </select>
          </div>

          <div className="lg:col-span-6">
            <span className="block text-xs font-bold text-slate-700 mb-1.5">Masa Berlaku Izin</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onSelectDays(opt.days)}
                  className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                    validDays === opt.days
                      ? "bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-500"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="block text-xs font-black">{opt.label}</span>
                  <span className="block text-[10px] text-slate-500 truncate">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={isSubmitting || !selectedEntityId}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition cursor-pointer"
          >
            {isSubmitting ? "Menyimpan Izin..." : "Terbitkan Izin Akses Digital"}
          </button>
        </div>
      </form>
    </div>
  );
}
