"use client";

import React from "react";
import type { Appointment } from "@/lib/types";

export interface DbDoctorOption {
  id: string;
  name: string;
  specialty: string;
  hospital: string;
}

interface AssignDpjpFormCardProps {
  selectedApt: Appointment | null;
  doctors: DbDoctorOption[];
  selectedDoctorId: string;
  inputPin: string;
  isSubmitting: boolean;
  onChangeDoctorId: (val: string) => void;
  onChangePin: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AssignDpjpFormCard({
  selectedApt,
  doctors,
  selectedDoctorId,
  inputPin,
  isSubmitting,
  onChangeDoctorId,
  onChangePin,
  onSubmit,
}: AssignDpjpFormCardProps) {
  return (
    <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
      <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-black uppercase text-amber-700">
            Formulir Penetapan DPJP &amp; Enkripsi Tiket Sesi
          </span>
          <h2 className="text-xl font-black text-slate-900 mt-0.5">
            Pasien: {selectedApt ? selectedApt.pasienNama : "Pilih Pasien"}
          </h2>
          <p className="text-xs text-slate-500">
            NIK: <span className="font-mono font-bold">{selectedApt?.pasienNik || "-"}</span> •
            Poli: {selectedApt?.poli || "-"}
          </p>
        </div>
        {selectedApt?.triaseLevel && (
          <span
            className={`px-3 py-1 rounded-full text-xs font-black uppercase self-start ${
              selectedApt.triaseLevel === "MERAH"
                ? "bg-red-600 text-white"
                : selectedApt.triaseLevel === "KUNING"
                ? "bg-amber-500 text-white"
                : "bg-emerald-600 text-white"
            }`}
          >
            Prioritas {selectedApt.triaseLevel}
          </span>
        )}
      </div>

      {selectedApt?.triaseVitals && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs">
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">TD</span>
            <strong className="font-mono">
              {selectedApt.triaseVitals.systolic}/{selectedApt.triaseVitals.diastolic}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">Nadi</span>
            <strong className="font-mono">{selectedApt.triaseVitals.heartRate}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">Suhu</span>
            <strong className="font-mono">{selectedApt.triaseVitals.temperature}°C</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">RR</span>
            <strong className="font-mono">{selectedApt.triaseVitals.respiratoryRate}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">SpO2</span>
            <strong className="font-mono">{selectedApt.triaseVitals.spo2}%</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-bold">BB/TB</span>
            <strong className="font-mono">
              {selectedApt.triaseVitals.beratBadan || "-"}/
              {selectedApt.triaseVitals.tinggiBadan || "-"}
            </strong>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="dpjp-doctor-select"
            className="block text-xs font-bold text-slate-700 uppercase mb-1.5"
          >
            Pilih Dokter Penanggung Jawab Pelayanan (DPJP) *
          </label>
          <select
            id="dpjp-doctor-select"
            value={selectedDoctorId}
            onChange={(e) => onChangeDoctorId(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white"
          >
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} — {doc.specialty} ({doc.hospital})
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 mt-1">
            Dokter yang dipilih akan menerima Active Encounter Ticket resmi untuk mengakses dan
            menandatangani RME pasien ini.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <label
            htmlFor="dpjp-consent-pin"
            className="block text-xs font-bold text-slate-700 uppercase"
          >
            Verifikasi 6-Digit PIN Persetujuan Pasien (Wajib)
          </label>
          <div className="flex gap-2">
            <input
              id="dpjp-consent-pin"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={inputPin}
              onChange={(e) => onChangePin(e.target.value.replace(/\D/g, ""))}
              placeholder="Masukkan 6 digit PIN dari layar aplikasi pasien"
              className="flex-1 px-4 py-2 border rounded-xl font-mono font-bold text-sm"
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Pasien wajib menyebutkan 6-digit kode PIN yang tampil pada portal pasien mereka sebagai
            bukti persetujuan penunjukan DPJP (OWASP ASVS V2.1).
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <p className="font-bold">Jaminan Pemisahan Hak Akses (Separation of Duties):</p>
          <p>
            • Staf Nakes <strong>tidak dapat membaca isi rekam medis masa lalu</strong> pasien.
          </p>
          <p>
            • Setelah tombol ditekan, status tiket berpindah ke dokter terkait, dan dokter di poli
            lain akan diblokir oleh gateway (BOLA/IDOR Defense).
          </p>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !selectedApt}
            className="px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer"
          >
            {isSubmitting
              ? "Memverifikasi PIN & Menyimpan..."
              : "Tetapkan DPJP & Terbitkan Encounter Ticket →"}
          </button>
        </div>
      </form>
    </div>
  );
}
