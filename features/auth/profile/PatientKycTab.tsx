"use client";

import React from "react";

interface PatientKycTabProps {
  isVerified: boolean;
  todayIso: string;
  nik: string;
  namaKtp: string;
  tanggalLahir: string;
  alamat: string;
  ktpFileName: string;
  selfieFileName: string;
  watermarkString: string;
  isSubmitting: boolean;
  onNikChange: (val: string) => void;
  onNamaKtpChange: (val: string) => void;
  onTanggalLahirChange: (val: string) => void;
  onAlamatChange: (val: string) => void;
  onKtpFileChange: (name: string) => void;
  onSelfieFileChange: (name: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PatientKycTab({
  isVerified,
  todayIso,
  nik,
  namaKtp,
  tanggalLahir,
  alamat,
  ktpFileName,
  selfieFileName,
  watermarkString,
  isSubmitting,
  onNikChange,
  onNamaKtpChange,
  onTanggalLahirChange,
  onAlamatChange,
  onKtpFileChange,
  onSelfieFileChange,
  onSubmit,
}: PatientKycTabProps) {
  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
      <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Identitas Kependudukan Resmi (e-KYC NIK)
          </h2>
          <p className="text-xs text-slate-500">
            Perubahan data identitas KTP membutuhkan peninjauan dokumen resmi oleh Admin Regulator.
          </p>
        </div>
        <span
          className={`text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
            isVerified
              ? "text-emerald-800 bg-emerald-50 border-emerald-200"
              : "text-amber-800 bg-amber-50 border-amber-200"
          }`}
        >
          {isVerified ? "Data Terkunci Resmi" : "Perlu Verifikasi"}
        </span>
      </div>

      {isVerified ? (
        <div className="p-6 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-4">
          <h3 className="text-emerald-900 font-black text-sm">
            Identitas Kependudukan Terverifikasi Satu Data Kesehatan
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-white rounded-xl border border-emerald-100">
              <span className="text-slate-500 font-bold block uppercase text-[10px]">
                Nomor NIK Resmi
              </span>
              <span className="font-mono font-bold text-slate-900 text-sm">{nik || "-"}</span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-emerald-100">
              <span className="text-slate-500 font-bold block uppercase text-[10px]">
                Nama Lengkap KTP
              </span>
              <span className="font-bold text-slate-900 text-sm">{namaKtp || "-"}</span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-emerald-100">
              <span className="text-slate-500 font-bold block uppercase text-[10px]">
                Tanggal Lahir
              </span>
              <span className="font-bold text-slate-900 text-sm">{tanggalLahir || "-"}</span>
            </div>
          </div>
          <p className="text-xs text-emerald-800 font-medium">
            Untuk menjaga keamanan medikolegal, perubahan identitas KTP terverifikasi hanya dapat
            diproses melalui verifikasi ulang loket faskes atau tiket kendala resmi.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="kyc-nik"
                className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
              >
                Nomor Induk Kependudukan (16 Digit) *
              </label>
              <input
                id="kyc-nik"
                type="text"
                required
                maxLength={16}
                value={nik}
                onChange={(e) => onNikChange(e.target.value.replace(/\D/g, ""))}
                placeholder="3171012304800001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="kyc-nama"
                className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
              >
                Nama Lengkap Sesuai KTP *
              </label>
              <input
                id="kyc-nama"
                type="text"
                required
                value={namaKtp}
                onChange={(e) => onNamaKtpChange(e.target.value)}
                placeholder="Nama persis di KTP asli"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="kyc-lahir"
                className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
              >
                Tanggal Lahir KTP *
              </label>
              <input
                id="kyc-lahir"
                type="date"
                required
                max={todayIso}
                value={tanggalLahir}
                onChange={(e) => onTanggalLahirChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="kyc-alamat"
                className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
              >
                Alamat Domisili KTP *
              </label>
              <input
                id="kyc-alamat"
                type="text"
                required
                value={alamat}
                onChange={(e) => onAlamatChange(e.target.value)}
                placeholder="Jl. Merdeka No. 45 Sleman"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 text-center space-y-2">
              <p className="text-xs font-bold text-slate-700">1. Foto Fisik KTP Asli *</p>
              <input
                type="file"
                id="ktpFile"
                className="sr-only"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) onKtpFileChange(e.target.files[0].name);
                }}
              />
              <label
                htmlFor="ktpFile"
                className="inline-block px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer shadow-2xs transition"
              >
                {ktpFileName ? `KTP: ${ktpFileName}` : "Pilih Berkas KTP"}
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 text-center space-y-2">
              <p className="text-xs font-bold text-slate-700">2. Swafoto Wajah (Selfie) *</p>
              <input
                type="file"
                id="selfieFile"
                className="sr-only"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0])
                    onSelfieFileChange(e.target.files[0].name);
                }}
              />
              <label
                htmlFor="selfieFile"
                className="inline-block px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer shadow-2xs transition"
              >
                {selfieFileName ? `Swafoto: ${selfieFileName}` : "Pilih Swafoto Wajah"}
              </label>
            </div>
          </div>

          <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900">
            <strong className="uppercase text-blue-800">Auto-Watermark Digital:</strong> Dokumen
            otomatis dibubuhi tanda air transparan{" "}
            <span className="font-mono font-bold">&quot;{watermarkString}&quot;</span> sebelum
            dikirim.
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer disabled:bg-slate-400"
            >
              {isSubmitting ? "Mengirim Pengajuan..." : "Ajukan Verifikasi e-KYC"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
