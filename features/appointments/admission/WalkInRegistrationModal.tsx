"use client";

import React from "react";

interface WalkInRegistrationModalProps {
  open: boolean;
  walkInNik: string;
  walkInPoli: string;
  walkInKeluhan: string;
  walkInError: string | null;
  isSubmitting: boolean;
  onChangeNik: (val: string) => void;
  onChangePoli: (val: string) => void;
  onChangeKeluhan: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function WalkInRegistrationModal({
  open,
  walkInNik,
  walkInPoli,
  walkInKeluhan,
  walkInError,
  isSubmitting,
  onChangeNik,
  onChangePoli,
  onChangeKeluhan,
  onClose,
  onSubmit,
}: WalkInRegistrationModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full space-y-4">
        <h3 className="text-lg font-black text-slate-900">
          Pendaftaran Pasien Datang Langsung (Walk-In)
        </h3>
        <p className="text-xs text-slate-500">
          Daftarkan pasien terdaftar (via NIK 16 digit) langsung ke antrean Loket Triase PostgreSQL.
        </p>

        {walkInError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs font-bold"
          >
            {walkInError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          <div>
            <label
              htmlFor="walkin-nik"
              className="block text-xs font-bold text-slate-700 uppercase mb-1"
            >
              Nomor Induk Kependudukan (NIK) *
            </label>
            <input
              id="walkin-nik"
              type="text"
              required
              maxLength={16}
              value={walkInNik}
              onChange={(e) => onChangeNik(e.target.value.replace(/\D/g, ""))}
              placeholder="3171012304800001"
              className="w-full px-4 py-2 rounded-xl border border-slate-300 font-mono text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="walkin-poli"
              className="block text-xs font-bold text-slate-700 uppercase mb-1"
            >
              Poli Pelayanan Dituju
            </label>
            <select
              id="walkin-poli"
              value={walkInPoli}
              onChange={(e) => onChangePoli(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
            >
              <option value="Poli Penyakit Dalam">Poli Penyakit Dalam</option>
              <option value="Poli Kardiologi (Jantung)">Poli Kardiologi (Jantung)</option>
              <option value="Poli Anak">Poli Anak</option>
              <option value="Instalasi Gawat Darurat (IGD)">
                Instalasi Gawat Darurat (IGD)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="walkin-keluhan"
              className="block text-xs font-bold text-slate-700 uppercase mb-1"
            >
              Keluhan Awal Pasien *
            </label>
            <textarea
              id="walkin-keluhan"
              required
              rows={3}
              value={walkInKeluhan}
              onChange={(e) => onChangeKeluhan(e.target.value)}
              placeholder="Ringkasan keluhan saat pasien melapor di loket..."
              className="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan & Kirim ke Triase"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
