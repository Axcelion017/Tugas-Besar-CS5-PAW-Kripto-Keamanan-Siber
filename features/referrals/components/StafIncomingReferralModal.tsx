"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import type { ReferralFaskesOption } from "./referral-constants";

interface StafIncomingReferralModalProps {
  isOpen: boolean;
  faskesOptions: ReferralFaskesOption[];
  inNik: string;
  inAsalFaskesId: string;
  inPoli: string;
  inDiagnosa: string;
  onClose: () => void;
  onNikChange: (v: string) => void;
  onAsalFaskesChange: (v: string) => void;
  onPoliChange: (v: string) => void;
  onDiagnosaChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function StafIncomingReferralModal({
  isOpen,
  faskesOptions,
  inNik,
  inAsalFaskesId,
  inPoli,
  inDiagnosa,
  onClose,
  onNikChange,
  onAsalFaskesChange,
  onPoliChange,
  onDiagnosaChange,
  onSubmit,
}: StafIncomingReferralModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Penerimaan Pasien Rujukan Masuk">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="staf-ref-nik"
            className="block text-xs font-bold text-slate-700 uppercase mb-1"
          >
            NIK atau ID Pasien Terdaftar *
          </label>
          <input
            id="staf-ref-nik"
            type="text"
            required
            value={inNik}
            onChange={(e) => onNikChange(e.target.value.trim())}
            placeholder="Contoh: 3171012304800001 atau P-101"
            className="w-full px-4 py-2 border border-slate-300 rounded-xl font-mono text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="staf-ref-asal"
            className="block text-xs font-bold text-slate-700 uppercase mb-1"
          >
            Fasilitas Kesehatan Asal Perujuk *
          </label>
          <select
            id="staf-ref-asal"
            value={inAsalFaskesId}
            onChange={(e) => onAsalFaskesChange(e.target.value)}
            className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          >
            {faskesOptions
              .filter((f) => f.id !== "FAS-01")
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nama} ({f.tipe})
                </option>
              ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="staf-ref-poli"
            className="block text-xs font-bold text-slate-700 uppercase mb-1"
          >
            Poli Spesialis yang Dituju *
          </label>
          <select
            id="staf-ref-poli"
            value={inPoli}
            onChange={(e) => onPoliChange(e.target.value)}
            className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
          >
            <option value="Poli Penyakit Dalam">Poli Penyakit Dalam</option>
            <option value="Poli Kardiologi (Jantung)">Poli Kardiologi (Jantung)</option>
            <option value="Poli Bedah Umum">Poli Bedah Umum</option>
            <option value="Poli Anak">Poli Anak</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="staf-ref-diagnosa"
            className="block text-xs font-bold text-slate-700 uppercase mb-1"
          >
            Ringkasan Klinis &amp; Diagnosa Sementara *
          </label>
          <textarea
            id="staf-ref-diagnosa"
            rows={3}
            required
            minLength={10}
            value={inDiagnosa}
            onChange={(e) => onDiagnosaChange(e.target.value)}
            placeholder="Contoh: Hipertensi urgensi dengan kebutuhan evaluasi kardiologi lanjutan."
            className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Terima Rujukan &amp; Daftarkan Antrean
          </button>
        </div>
      </form>
    </Modal>
  );
}
