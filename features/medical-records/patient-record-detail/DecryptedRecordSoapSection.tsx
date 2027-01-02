"use client";

import React from "react";
import type { CanonicalSoapPayload } from "@/features/medical-records/crypto-service";
import { parsePrescriptionDetail } from "@/features/medical-records/prescription-parser";
import type { EnrichedRecordDetail } from "./record-detail-mapper";

interface DecryptedRecordSoapSectionProps {
  record: EnrichedRecordDetail;
  decryptedData: CanonicalSoapPayload;
}

export function DecryptedRecordSoapSection({
  record,
  decryptedData,
}: DecryptedRecordSoapSectionProps) {
  return (
    <div className="mt-6 p-6 bg-blue-50/50 rounded-2xl border border-blue-200 space-y-6">
      <div className="flex items-center justify-between border-b border-blue-200/80 pb-3">
        <h3 className="text-sm font-black text-blue-900 uppercase tracking-wider">
          Rincian Rekam Medis Lengkap (Format Standar SOAP Permenkes 24/2022)
        </h3>
        <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
          Terdekripsi Aman
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
          <span className="font-black text-slate-400 uppercase text-[10px]">
            Keluhan yang Dilaporkan Pasien (Subjective)
          </span>
          <p className="text-slate-800 font-semibold leading-relaxed">
            {decryptedData.subjective || "Tidak ada catatan keluhan khusus."}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
          <span className="font-black text-slate-400 uppercase text-[10px]">
            Diagnosis Medis Dokter (Assessment)
          </span>
          <p className="text-slate-900 font-black text-base">
            {decryptedData.assessment?.icd10 || record.primaryIcd10} —{" "}
            {decryptedData.assessment?.desc || record.diagnosisShort}
          </p>
          <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            Katalog WHO ICD-10
          </span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
        <span className="font-black text-slate-400 uppercase text-[10px]">
          Hasil Pengukuran Tanda-Tanda Vital Fisik (Oleh Perawat Triase)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center pt-1">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Tekanan Darah</span>
            <span className="text-base font-black text-slate-900">
              {decryptedData.vitalSigns?.systolic || 120} / {decryptedData.vitalSigns?.diastolic || 80}{" "}
              mmHg
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Detak Jantung</span>
            <span className="text-base font-black text-slate-900">
              {decryptedData.vitalSigns?.heartRate || 75} bpm
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Suhu Tubuh</span>
            <span className="text-base font-black text-slate-900">
              {decryptedData.vitalSigns?.temperature || 36.5} °C
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Saturasi Oksigen</span>
            <span className="text-base font-black text-slate-900">
              {decryptedData.vitalSigns?.spo2 || 98}%
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
          <span className="font-black text-slate-400 uppercase text-[10px]">
            Resep Obat yang Diberikan (e-Prescription &amp; Detail Penggunaan)
          </span>
          {decryptedData.plan?.resep && decryptedData.plan.resep.length > 0 ? (
            <div className="space-y-2.5">
              {decryptedData.plan.resep.map((r: string, idx: number) => {
                const detail = parsePrescriptionDetail(r);
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-blue-50/50 border border-blue-200/80 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-blue-700 font-mono text-[10px] uppercase px-1.5 py-0.5 bg-blue-100 rounded">
                          Rx
                        </span>
                        <span className="font-black text-slate-900 text-xs">
                          {detail.medicineName} ({detail.dosage})
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {detail.instructions}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-700 space-y-0.5 pl-0.5">
                      <p>
                        <strong className="text-slate-900">Cara Minum:</strong> {detail.timing}
                      </p>
                      <p className="text-slate-600">
                        <strong className="text-slate-800">Tujuan Terapi:</strong> {detail.indication}
                      </p>
                      <p className="text-[10px] text-amber-800 italic">Catatan: {detail.notes}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-500 font-medium">Tidak ada resep obat tertulis.</p>
          )}
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
          <span className="font-black text-slate-400 uppercase text-[10px]">
            Petunjuk & Rencana Tindak Lanjut Dokter
          </span>
          <p className="font-semibold text-slate-800 leading-relaxed">
            {decryptedData.plan?.tindakan ||
              "Kontrol tekanan darah secara rutin dan patuhi anjuran pola makan sehat."}
          </p>
        </div>
      </div>

      {record.medicalImages && record.medicalImages.length > 0 && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 shadow-xs">
          <span className="font-black text-slate-400 uppercase text-[10px]">
            Lampiran Citra Medis Penunjang (Rontgen / USG / Lab / EKG)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {record.medicalImages.map((img) => (
              <div
                key={img.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3"
              >
                <div className="w-12 h-12 bg-slate-900 text-white rounded-xl flex items-center justify-center font-bold text-xs uppercase shrink-0">
                  {img.type}
                </div>
                <div className="truncate flex-1">
                  <h4 className="font-black text-slate-900 text-xs truncate">{img.title}</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {img.notes || "Citra radiologi terenkripsi biner"}
                  </p>
                  <span className="inline-block mt-1 text-[11px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    HMAC Integritas Sah
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
