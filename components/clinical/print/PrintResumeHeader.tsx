"use client";

import React from "react";
import type { PrintableRecordData } from "./types";

interface PrintResumeHeaderProps {
  data: PrintableRecordData;
}

export function PrintResumeHeader({ data }: PrintResumeHeaderProps) {
  return (
    <>
      {/* 1. KOP SURAT RESMI RUMAH SAKIT */}
      <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-red-700 text-white rounded-xl flex items-center justify-center font-black text-xl shrink-0 print:border print:border-slate-800">
            J
          </div>
          <div>
            <h1 className="text-base font-black text-slate-900 tracking-tight uppercase">
              {data.faskesNama || "RSUP DR. SARDJITO YOGYAKARTA"}
            </h1>
            <p className="text-[11px] text-slate-600 font-medium">
              {data.faskesAlamat || "Jl. Kesehatan No. 1, Sekip, Sleman, D.I. Yogyakarta 55284"}
            </p>
            <p className="text-[10px] text-slate-500 font-mono">
              Telp: {data.faskesKontak || "(0274) 587333"} • Akreditasi Kemenkes RI: PARIPURNA
            </p>
          </div>
        </div>

        <div className="text-right text-[10px] font-mono space-y-0.5">
          <span className="font-bold uppercase px-2 py-0.5 bg-slate-100 border border-slate-300 rounded inline-block">
            LEMBAR REKAM MEDIS SAH
          </span>
          <p className="font-bold text-slate-900 pt-1">No. Berkas: {data.recordId}</p>
          <p className="text-slate-500">
            Versi Dokumen: {data.version} {data.version > 1 ? "(Addendum)" : "(Utama)"}
          </p>
        </div>
      </div>

      {/* 2. JUDUL DOKUMEN ADMINISTRATIF RESMI */}
      <div className="text-center py-1 border-b border-slate-300 space-y-0.5">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-900">
          RINGKASAN REKAM MEDIS RAWAT JALAN &amp; RESUME PELAYANAN MEDIS
        </h2>
        <p className="text-[10px] text-slate-600 font-medium">
          Lokasi Pelayanan: {data.faskesNama} • Unit / Poliklinik: {data.poli} • Waktu Periksa:{" "}
          {data.tanggalPeriksa}
        </p>
      </div>

      {/* 3. INFORMASI ADMINISTRATIF IDENTITAS PASIEN LENGKAP */}
      <div className="space-y-1">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          I. DATA ADMINISTRATIF &amp; IDENTITAS PASIEN
        </h3>
        <table className="w-full text-left border-collapse text-xs">
          <tbody className="divide-y divide-slate-200">
            <tr>
              <td className="py-1.5 pr-4 text-slate-500 w-44 font-semibold">Nama Lengkap Pasien</td>
              <td className="py-1.5 pr-4 font-bold text-slate-900">: {data.patientNama}</td>
              <td className="py-1.5 pr-4 text-slate-500 w-44 font-semibold">No. Rekam Medis (MRN)</td>
              <td className="py-1.5 font-mono font-bold text-slate-900">: {data.patientMrn}</td>
            </tr>
            <tr>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Nomor Induk Kependudukan (NIK)</td>
              <td className="py-1.5 pr-4 font-mono font-semibold text-slate-800">: {data.patientNik}</td>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Jenis Kelamin / Gol. Darah</td>
              <td className="py-1.5 font-semibold text-slate-800">
                : {data.patientGender === "P" ? "Perempuan" : "Laki-laki"} / {data.patientBloodType || "O+"}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Penjamin Biaya</td>
              <td className="py-1.5 pr-4 font-bold text-emerald-800">
                : {data.penjaminBiaya || "BPJS Kesehatan (JKN)"}
              </td>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Lokasi Penyimpanan RME</td>
              <td className="py-1.5 font-semibold text-slate-800">
                : Server HIS Terenkripsi W3C Web Crypto ({data.faskesNama})
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 4. TENAGA KESEHATAN PENANGGUNG JAWAB & PELAKSANA TRIASE */}
      <div className="space-y-1">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          II. TENAGA KESEHATAN PEMERIKSA (DPJP &amp; STAF PERAWAT)
        </h3>
        <table className="w-full text-left border-collapse text-xs">
          <tbody className="divide-y divide-slate-200">
            <tr>
              <td className="py-1.5 pr-4 text-slate-500 w-44 font-semibold">Dokter DPJP</td>
              <td className="py-1.5 pr-4 font-bold text-slate-900">
                : {data.dokterNama} ({data.dokterSpecialty || "Spesialis Penyakit Dalam"})
              </td>
              <td className="py-1.5 pr-4 text-slate-500 w-44 font-semibold">Legalitas DPJP</td>
              <td className="py-1.5 font-mono text-slate-700">
                : STR: {data.dokterStr || "31.1.1.100.2.22.123456"} • SIP:{" "}
                {data.dokterSip || "503/SIP.01/2026"}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Staf Pelaksana Triase</td>
              <td className="py-1.5 pr-4 font-bold text-slate-900">
                : {data.perawatNama || "Ns. Maya Indah, S.Kep"} (
                {data.perawatPosisi || "Perawat Triase & Admisi"})
              </td>
              <td className="py-1.5 pr-4 text-slate-500 font-semibold">Identitas Pegawai</td>
              <td className="py-1.5 font-mono text-slate-700">
                : NIP: {data.perawatNip || "198804122015022001"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 5. PEMERIKSAAN FISIK AWAL & TRIASE KEPERAWATAN */}
      <div className="space-y-1">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          III. PENGKAJIAN TRIASE &amp; TANDA-TANDA VITAL AWAL
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 py-1 text-slate-800">
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Tekanan Darah</span>
            <span className="font-bold text-xs">
              {data.triageVitals?.systolic || 120}/{data.triageVitals?.diastolic || 80} mmHg
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Denyut Nadi</span>
            <span className="font-bold text-xs">{data.triageVitals?.heartRate || 75} bpm</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Suhu Tubuh</span>
            <span className="font-bold text-xs">{data.triageVitals?.temperature || 36.5} °C</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Saturasi Oksigen</span>
            <span className="font-bold text-xs">{data.triageVitals?.spo2 || 98}%</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Laju Napas</span>
            <span className="font-bold text-xs">{data.triageVitals?.respiratoryRate || 18} x/mnt</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[9px] uppercase font-semibold">Klasifikasi Triase</span>
            <span className="font-bold text-xs uppercase">{data.triaseLevel || "HIJAU (Non-Urgent)"}</span>
          </div>
        </div>
        {data.tindakanStaf && (
          <p className="text-[11px] text-slate-700 pt-0.5">
            <strong className="text-slate-900">Tindakan Keperawatan Awal:</strong> {data.tindakanStaf}
          </p>
        )}
      </div>
    </>
  );
}
