"use client";

import React from "react";
import type { Appointment, TriaseLevel } from "@/lib/types";
import type { TriageCdsResult } from "./triage-utils";

interface TriageFormPanelProps {
  selectedApt: Appointment | null;
  cds: TriageCdsResult;
  systolic: string;
  diastolic: string;
  heartRate: string;
  temperature: string;
  respiratoryRate: string;
  spo2: string;
  beratBadan: string;
  tinggiBadan: string;
  triaseLevel: TriaseLevel;
  catatanPerawat: string;
  isSubmitting: boolean;
  onSystolicChange: (v: string) => void;
  onDiastolicChange: (v: string) => void;
  onHeartRateChange: (v: string) => void;
  onTemperatureChange: (v: string) => void;
  onRespiratoryRateChange: (v: string) => void;
  onSpo2Change: (v: string) => void;
  onBeratBadanChange: (v: string) => void;
  onTinggiBadanChange: (v: string) => void;
  onTriaseLevelChange: (lvl: TriaseLevel) => void;
  onCatatanChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function TriageFormPanel({
  selectedApt,
  cds,
  systolic,
  diastolic,
  heartRate,
  temperature,
  respiratoryRate,
  spo2,
  beratBadan,
  tinggiBadan,
  triaseLevel,
  catatanPerawat,
  isSubmitting,
  onSystolicChange,
  onDiastolicChange,
  onHeartRateChange,
  onTemperatureChange,
  onRespiratoryRateChange,
  onSpo2Change,
  onBeratBadanChange,
  onTinggiBadanChange,
  onTriaseLevelChange,
  onCatatanChange,
  onSubmit,
}: TriageFormPanelProps) {
  return (
    <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
      <div className="border-b border-slate-100 pb-4">
        <span className="text-[10px] font-black uppercase text-amber-700">
          Pemeriksaan Fisik Pasien Terpilih
        </span>
        <h2 className="text-xl font-black text-slate-900 mt-0.5">
          {selectedApt ? selectedApt.pasienNama : "Pilih Pasien"}
        </h2>
        <p className="text-xs text-slate-500">
          NIK: <span className="font-mono font-bold">{selectedApt?.pasienNik || "-"}</span> •
          Keluhan: &quot;{selectedApt?.keluhanAwal || "-"}&quot;
        </p>
      </div>

      {cds.abnormalAlerts.length > 0 && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border-2 border-red-400 text-red-900 text-xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-black uppercase tracking-wider text-red-700">
              PERINGATAN TANDA VITAL ABNORMAL (CLINICAL DECISION SUPPORT)
            </span>
            {triaseLevel === "HIJAU" && (
              <button
                type="button"
                onClick={() =>
                  onTriaseLevelChange(cds.isSpo2Critical || cds.isBpCritical ? "MERAH" : "KUNING")
                }
                className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[10px] font-black uppercase cursor-pointer"
              >
                Set Triase {cds.isSpo2Critical || cds.isBpCritical ? "MERAH" : "KUNING"}
              </button>
            )}
          </div>
          <ul className="list-disc pl-4 space-y-0.5 font-semibold">
            {cds.abnormalAlerts.map((alertText) => (
              <li key={alertText}>{alertText}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <div>
          <span className="block text-xs font-bold text-slate-700 uppercase mb-2">
            Klasifikasi Tingkat Kegawatan Triase Faskes *
          </span>
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onTriaseLevelChange("HIJAU")}
              className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                triaseLevel === "HIJAU"
                  ? "bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-500"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs font-black uppercase">Hijau (Non-Urgent)</p>
              <span className="text-[10px] opacity-80">Stabil, rawat jalan rutin</span>
            </button>

            <button
              type="button"
              onClick={() => onTriaseLevelChange("KUNING")}
              className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                triaseLevel === "KUNING"
                  ? "bg-amber-50 border-amber-400 text-amber-900 ring-2 ring-amber-500"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs font-black uppercase">Kuning (Urgent)</p>
              <span className="text-[10px] opacity-80">Gejala sedang, butuh prioritas</span>
            </button>

            <button
              type="button"
              onClick={() => onTriaseLevelChange("MERAH")}
              className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                triaseLevel === "MERAH"
                  ? "bg-red-50 border-red-400 text-red-900 ring-2 ring-red-500"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs font-black uppercase">Merah (Emergency)</p>
              <span className="text-[10px] opacity-80">Gawat darurat ke IGD</span>
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-slate-700 uppercase mb-2">
            Pengukuran Tanda-Tanda Vital Awal
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="triage-sys" className="text-[10px] font-bold text-slate-600 uppercase">
                Tensi Sistolik (mmHg)
              </label>
              <input
                id="triage-sys"
                type="number"
                required
                value={systolic}
                onChange={(e) => onSystolicChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isBpCritical ? "border-red-500 bg-red-50 text-red-900" : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-dia" className="text-[10px] font-bold text-slate-600 uppercase">
                Tensi Diastolik (mmHg)
              </label>
              <input
                id="triage-dia"
                type="number"
                required
                value={diastolic}
                onChange={(e) => onDiastolicChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isBpCritical ? "border-red-500 bg-red-50 text-red-900" : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-hr" className="text-[10px] font-bold text-slate-600 uppercase">
                Detak Jantung (bpm)
              </label>
              <input
                id="triage-hr"
                type="number"
                required
                value={heartRate}
                onChange={(e) => onHeartRateChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isHrAbnormal
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-temp" className="text-[10px] font-bold text-slate-600 uppercase">
                Suhu Tubuh (°C)
              </label>
              <input
                id="triage-temp"
                type="number"
                step="0.1"
                required
                value={temperature}
                onChange={(e) => onTemperatureChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isTempAbnormal
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-rr" className="text-[10px] font-bold text-slate-600 uppercase">
                Pernapasan (x/mnt)
              </label>
              <input
                id="triage-rr"
                type="number"
                required
                value={respiratoryRate}
                onChange={(e) => onRespiratoryRateChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isRrAbnormal
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-spo2" className="text-[10px] font-bold text-slate-600 uppercase">
                Saturasi SpO2 (%)
              </label>
              <input
                id="triage-spo2"
                type="number"
                required
                value={spo2}
                onChange={(e) => onSpo2Change(e.target.value)}
                className={`w-full mt-1 px-3 py-2 border rounded-xl font-bold text-sm ${
                  cds.isSpo2Critical
                    ? "border-red-500 bg-red-50 text-red-900"
                    : "border-slate-300"
                }`}
              />
            </div>
            <div>
              <label htmlFor="triage-bb" className="text-[10px] font-bold text-slate-600 uppercase">
                Berat Badan (kg)
              </label>
              <input
                id="triage-bb"
                type="number"
                step="0.1"
                required
                value={beratBadan}
                onChange={(e) => onBeratBadanChange(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-xl font-bold text-sm"
              />
            </div>
            <div>
              <label htmlFor="triage-tb" className="text-[10px] font-bold text-slate-600 uppercase">
                Tinggi Badan (cm)
              </label>
              <input
                id="triage-tb"
                type="number"
                step="0.1"
                required
                value={tinggiBadan}
                onChange={(e) => onTinggiBadanChange(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-xl font-bold text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="triage-notes"
            className="block text-xs font-bold text-slate-700 uppercase mb-1"
          >
            Catatan Pengkajian Perawat Triase
          </label>
          <textarea
            id="triage-notes"
            rows={3}
            value={catatanPerawat}
            onChange={(e) => onCatatanChange(e.target.value)}
            placeholder="Catatan keluhan spesifik, risiko jatuh, atau observasi perawat..."
            className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !selectedApt}
            className="px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer"
          >
            {isSubmitting ? "Menyimpan ke PostgreSQL..." : "Simpan & Klasifikasikan Triase →"}
          </button>
        </div>
      </form>
    </div>
  );
}
