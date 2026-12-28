"use client";

import React from "react";

interface PatientMandiriTabProps {
  phone: string;
  golDarah: string;
  alergi: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  isSubmitting: boolean;
  onPhoneChange: (val: string) => void;
  onGolDarahChange: (val: string) => void;
  onAlergiChange: (val: string) => void;
  onEmergencyNameChange: (val: string) => void;
  onEmergencyRelationChange: (val: string) => void;
  onEmergencyPhoneChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PatientMandiriTab({
  phone,
  golDarah,
  alergi,
  emergencyName,
  emergencyRelation,
  emergencyPhone,
  isSubmitting,
  onPhoneChange,
  onGolDarahChange,
  onAlergiChange,
  onEmergencyNameChange,
  onEmergencyRelationChange,
  onEmergencyPhoneChange,
  onSubmit,
}: PatientMandiriTabProps) {
  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
      <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Biodata Mandiri & Kontak Darurat Pemilik Akun
          </h2>
          <p className="text-xs text-slate-500">
            Dapat diubah langsung kapan saja tanpa memerlukan persetujuan ulang Admin.
          </p>
        </div>
        <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
          Pembaruan Langsung
        </span>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="profil-phone"
              className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
            >
              Nomor WhatsApp / HP
            </label>
            <input
              id="profil-phone"
              type="tel"
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="08123456789"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="profil-goldarah"
              className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
            >
              Golongan Darah
            </label>
            <select
              id="profil-goldarah"
              value={golDarah}
              onChange={(e) => onGolDarahChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              {["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="profil-alergi"
            className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
          >
            Riwayat Alergi Obat & Makanan
          </label>
          <input
            id="profil-alergi"
            type="text"
            value={alergi}
            onChange={(e) => onAlergiChange(e.target.value)}
            placeholder="Contoh: Penicillin, Seafood, Paracetamol (pisahkan dengan koma)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
          <p className="text-xs text-slate-500 mt-1">
            Digunakan sistem untuk memunculkan peringatan kontraindikasi resep di ruang periksa
            dokter.
          </p>
        </div>

        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
            Kontak Darurat Keluarga (IGD)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="emg-name" className="block text-xs font-bold text-slate-600 mb-1">
                Nama Kontak
              </label>
              <input
                id="emg-name"
                type="text"
                value={emergencyName}
                onChange={(e) => onEmergencyNameChange(e.target.value)}
                placeholder="Nama wali / keluarga"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
              />
            </div>
            <div>
              <label htmlFor="emg-rel" className="block text-xs font-bold text-slate-600 mb-1">
                Hubungan
              </label>
              <input
                id="emg-rel"
                type="text"
                value={emergencyRelation}
                onChange={(e) => onEmergencyRelationChange(e.target.value)}
                placeholder="Pasangan / Orang Tua"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
              />
            </div>
            <div>
              <label htmlFor="emg-phone" className="block text-xs font-bold text-slate-600 mb-1">
                Nomor HP Darurat
              </label>
              <input
                id="emg-phone"
                type="tel"
                value={emergencyPhone}
                onChange={(e) => onEmergencyPhoneChange(e.target.value)}
                placeholder="0812000000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer disabled:bg-slate-400"
          >
            {isSubmitting ? "Menyimpan..." : "Simpan Data Mandiri"}
          </button>
        </div>
      </form>
    </section>
  );
}
