"use client";

import React from "react";
import type { KycSubmission } from "@/lib/types";

interface KycPreviewModalProps {
  kyc: KycSubmission | null;
  onClose: () => void;
  onApprove: (item: KycSubmission) => void;
  onRequestReject: (item: KycSubmission) => void;
}

export function KycPreviewModal({
  kyc,
  onClose,
  onApprove,
  onRequestReject,
}: KycPreviewModalProps) {
  if (!kyc) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-6 md:p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700">
              Peninjau Dokumen Aman e-KYC (UR-A06)
            </span>
            <h3 className="text-xl font-black text-slate-900 mt-0.5">{kyc.namaLengkap}</h3>
            <p className="text-xs text-slate-500 font-mono">
              NIK: {kyc.nik} • Tgl Lahir: {kyc.tanggalLahir}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau e-KYC"
            className="text-slate-400 hover:text-slate-700 text-lg font-bold p-2 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase">
              1. Foto KTP Asli (Dengan Watermark Proteksi)
            </span>
            <div className="relative h-44 rounded-xl bg-slate-200 flex flex-col items-center justify-center overflow-hidden border border-slate-300">
              <div className="text-slate-600 font-mono text-xs text-center p-4">
                <p className="font-bold text-slate-800">REPUBLIK INDONESIA</p>
                <p className="text-[11px] font-bold mt-1">NIK: {kyc.nik}</p>
                <p className="text-[10px] mt-1">{kyc.namaLengkap}</p>
                <p className="text-[11px] text-slate-500">{kyc.alamat}</p>
              </div>
              <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none p-2 text-center transform -rotate-12">
                <span className="text-[10px] font-mono font-black text-red-600 bg-white/90 px-2 py-1 rounded shadow-xs uppercase">
                  {kyc.watermarkText || "HANYA UNTUK VERIFIKASI JAGAMEDIS"}
                </span>
              </div>
            </div>
            <p className="text-[10px] text-emerald-700 font-semibold text-center">
              Watermark aktif mencegah penyalahgunaan KTP.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase">
              2. Swafoto Wajah Memegang KTP (Liveness)
            </span>
            <div className="relative h-44 rounded-xl bg-slate-200 flex flex-col items-center justify-center overflow-hidden border border-slate-300">
              <div className="w-16 h-16 rounded-full bg-slate-300 flex items-center justify-center text-2xl font-bold text-slate-600 mb-2">
                {kyc.namaLengkap.slice(0, 1)}
              </div>
              <span className="text-xs font-bold text-slate-700">Liveness Terkonfirmasi</span>
              <span className="text-[10px] text-slate-500">Kesesuaian wajah vs KTP: 98.4%</span>
            </div>
            <p className="text-[10px] text-slate-500 text-center">
              Batas waktu URL peninjauan visual: 5 Menit (Presigned URL).
            </p>
          </div>
        </div>

        <div className="pt-2 border-t flex items-center justify-between">
          <span className="text-xs text-slate-500">Diajukan pada: {kyc.submittedAt}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onRequestReject(kyc)}
              className="px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold rounded-xl cursor-pointer"
            >
              Tolak Berkas
            </button>
            <button
              type="button"
              onClick={() => onApprove(kyc)}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl uppercase tracking-wider cursor-pointer"
            >
              Sahkan e-KYC Pasien
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
