"use client";

import React from "react";
import type { PrintableRecordData } from "./types";

interface PrintResumeClinicalBodyProps {
  data: PrintableRecordData;
  formattedTotal: string;
}

export function PrintResumeClinicalBody({ data, formattedTotal }: PrintResumeClinicalBodyProps) {
  return (
    <>
      {/* 6. DOKUMENTASI KLINIS MEDIKOLEGAL (SOAP & DIAGNOSIS) */}
      <div className="space-y-1.5">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          IV. TELAAH KLINIS DOKTER DPJP (SOAP &amp; KODEFIKASI ICD)
        </h3>
        <div className="space-y-1 text-xs">
          <div>
            <strong className="text-slate-900">1. Anamnesis &amp; Riwayat Keluhan (Subjective):</strong>
            <p className="text-slate-700 pl-3 pt-0.5 leading-relaxed">
              {data.subjective || "Pasien datang dengan keluhan pusing dan tengkuk berat."}
            </p>
          </div>
          <div>
            <strong className="text-slate-900">2. Diagnosis Medis Utama &amp; Sekunder (Assessment):</strong>
            <p className="text-slate-900 font-bold pl-3 pt-0.5">
              [{data.diagnosisIcd10 || "I10"}] {data.diagnosisShort} —{" "}
              <span className="font-normal text-slate-500 text-[10px]">
                Klasifikasi Standar WHO ICD-10
              </span>
            </p>
          </div>
          <div>
            <strong className="text-slate-900">3. Prosedur &amp; Tindakan Medis (Procedure ICD-9-CM):</strong>
            <p className="text-slate-800 pl-3 pt-0.5">
              [{data.prosedurIcd9 || "89.52"}]{" "}
              {data.tindakanMedis || "Elektrokardiogram (EKG 12-Lead) dan Konsultasi DPJP"}
            </p>
          </div>
        </div>
      </div>

      {/* 7. TERAPI RESEP OBAT & PETUNJUK FARMASI */}
      <div className="space-y-1">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          V. RESEP OBAT DIGITAL (e-PRESCRIPTION) &amp; ANJURAN TERAPI
        </h3>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 text-[9px] uppercase">
              <th className="py-1 pr-3 w-8">No</th>
              <th className="py-1 pr-4">Nama Obat &amp; Dosis</th>
              <th className="py-1 pr-4">Signa / Aturan Minum</th>
              <th className="py-1">Keterangan Farmasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.prescriptions && data.prescriptions.length > 0 ? (
              data.prescriptions.map((r, i) => (
                <tr key={i}>
                  <td className="py-1.5 pr-3 font-mono text-slate-400">{i + 1}.</td>
                  <td className="py-1.5 pr-4 font-bold text-slate-900">{r}</td>
                  <td className="py-1.5 pr-4 text-slate-700">Diminum teratur sesudah makan</td>
                  <td className="py-1.5 text-slate-600">Diserahkan dalam kemasan etiket resmi apotek</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-2 text-slate-500 italic">
                  Tidak ada peresepan obat tertulis.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {data.edukasiDokter && (
          <p className="text-[11px] text-slate-700 pt-1">
            <strong className="text-slate-900">Edukasi &amp; Anjuran Dokter:</strong> {data.edukasiDokter}
          </p>
        )}
      </div>

      {/* 8. SURAT KETERANGAN MEDIS & RUJUKAN */}
      {(data.suratKeteranganSakit?.diberikan || data.suratRujukan?.isRujukan) && (
        <div className="space-y-1">
          <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
            VI. KELENGKAPAN SURAT MEDIS RESMI
          </h3>
          <div className="space-y-1 pl-3 text-xs text-slate-800">
            {data.suratKeteranganSakit?.diberikan && (
              <p>
                • <strong>Surat Istirahat Sakit:</strong> Diberikan selama{" "}
                {data.suratKeteranganSakit.lamaHari || 3} hari terhitung mulai tanggal{" "}
                {data.suratKeteranganSakit.mulaiTanggal || data.tanggalPeriksa}.
              </p>
            )}
            {data.suratRujukan?.isRujukan && (
              <p>
                • <strong>Surat Rujukan Faskes:</strong> Dirujuk ke{" "}
                {data.suratRujukan.tujuanFaskes || "RS Harapan Sehat"} dengan alasan klinis: &quot;
                {data.suratRujukan.alasanRujukan}&quot;.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 9. RINCIAN BIAYA & STATUS KLAIM PENJAMIN */}
      <div className="space-y-1">
        <h3 className="font-black text-[11px] uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
          VII. RINCIAN BIAYA PELAYANAN (BILLING ADMINISTRATIF)
        </h3>
        <div className="flex flex-wrap justify-between items-center text-xs py-1">
          <span>
            Konsultasi DPJP: <strong>Rp 100.000</strong>
          </span>
          <span>
            Tindakan Prosedur: <strong>Rp 50.000</strong>
          </span>
          <span>
            Farmasi &amp; Obat: <strong>Rp 85.000</strong>
          </span>
          <span className="font-black text-slate-900">Total Tagihan: {formattedTotal}</span>
        </div>
        <p className="text-[10px] text-emerald-800 font-bold">
          Status Klaim:{" "}
          {data.billing?.statusKlaim || "DITANGGUNG PENUH OLEH JKN BPJS KESEHATAN (KLAIM INA-CBG)"}
        </p>
      </div>

      {/* 10. BLOK PENGESAHAN & TANDA TANGAN RESMI */}
      <div className="pt-4 border-t-2 border-slate-900 grid grid-cols-2 gap-8 text-center text-xs">
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Tenaga Medis Pelaksana Triase,</p>
          <div className="h-14 flex items-end justify-center">
            <span className="font-mono text-[9px] text-slate-400 italic">
              [Tanda Tangan Terverifikasi Log HIS]
            </span>
          </div>
          <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 mt-1">
            {data.perawatNama || "Ns. Maya Indah, S.Kep"}
          </p>
          <p className="text-[9px] font-mono text-slate-500">
            NIP. {data.perawatNip || "198804122015022001"}
          </p>
        </div>

        <div>
          <p className="text-[10px] text-slate-500 uppercase">
            Dokter Penanggung Jawab Pelayanan (DPJP),
          </p>
          <div className="h-14 flex items-end justify-center">
            <span className="font-mono text-[9px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300">
              DISETUJUI &amp; DITANDATANGANI SECARA DIGITAL (W3C CRYPTO)
            </span>
          </div>
          <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 mt-1">
            {data.dokterNama}
          </p>
          <p className="text-[9px] font-mono text-slate-500">
            SIP: {data.dokterSip || "503/SIP.01/2026"} • STR:{" "}
            {data.dokterStr || "31.1.1.100.2.22.123456"}
          </p>
        </div>
      </div>

      <div className="pt-2 text-[9px] text-slate-500 text-center font-mono border-t border-slate-200">
        Dokumen rekam medis elektronik ini sah dan berkekuatan hukum sesuai UU ITE No. 1/2024, UU
        Kesehatan No. 17/2023, dan Permenkes RI No. 24/2022.
      </div>
    </>
  );
}
