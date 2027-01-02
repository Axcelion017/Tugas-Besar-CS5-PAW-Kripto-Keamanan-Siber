"use client";

import React from "react";
import {
  URGENCY_OPTIONS,
  type HandledPatientOption,
  type ReferralFaskesOption,
} from "./referral-constants";

interface NakesReferralFormProps {
  faskesList: ReferralFaskesOption[];
  faskesTujuanId: string;
  urgensi: "RUTIN" | "MENDESAK" | "GAWAT_DARURAT";
  spesialisasiTujuan: string;
  alasanRujukan: string;
  isSubmitting: boolean;
  targetPatient: HandledPatientOption | null;
  targetFaskes: ReferralFaskesOption | null;
  onFaskesChange: (val: string) => void;
  onUrgensiChange: (val: "RUTIN" | "MENDESAK" | "GAWAT_DARURAT") => void;
  onSpesialisasiChange: (val: string) => void;
  onAlasanChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function NakesReferralForm({
  faskesList,
  faskesTujuanId,
  urgensi,
  spesialisasiTujuan,
  alasanRujukan,
  isSubmitting,
  targetPatient,
  targetFaskes,
  onFaskesChange,
  onUrgensiChange,
  onSpesialisasiChange,
  onAlasanChange,
  onSubmit,
}: NakesReferralFormProps) {
  return (
    <section className="lg:col-span-7 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-base font-black text-slate-900">
          Formulir Surat Rujukan Faskes Lanjutan
        </h2>
        <span className="text-[11px] font-mono font-bold text-slate-500">Masa Izin: 30 Hari</span>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <span className="block text-xs font-bold text-slate-600 uppercase mb-2">
            Tingkat Urgensi Transfer Rujukan
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {URGENCY_OPTIONS.map((opt) => {
              const active = urgensi === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUrgensiChange(opt.id)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    active
                      ? opt.id === "GAWAT_DARURAT"
                        ? "bg-red-50 border-red-400 text-red-900"
                        : "bg-emerald-50 border-emerald-500 text-emerald-950"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-black">{opt.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="rujukan-faskes"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Fasilitas Kesehatan Tujuan *
            </label>
            <select
              id="rujukan-faskes"
              value={faskesTujuanId}
              onChange={(e) => onFaskesChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              {faskesList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nama} ({f.tipe})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rujukan-spesialisasi"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Poliklinik / Spesialisasi Tujuan *
            </label>
            <input
              id="rujukan-spesialisasi"
              type="text"
              required
              value={spesialisasiTujuan}
              onChange={(e) => onSpesialisasiChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="rujukan-alasan"
            className="block text-xs font-bold text-slate-600 uppercase mb-1"
          >
            Alasan Klinis &amp; Indikasi Rujukan Medis *
          </label>
          <textarea
            id="rujukan-alasan"
            required
            minLength={10}
            rows={4}
            value={alasanRujukan}
            onChange={(e) => onAlasanChange(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !targetPatient || !targetFaskes}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Menyimpan ke PostgreSQL..." : "Terbitkan Surat Rujukan Digital →"}
          </button>
        </div>
      </form>
    </section>
  );
}
