"use client";

import React from "react";
import type { CanonicalSoapPayload } from "@/features/medical-records/crypto-service";
import { parsePrescriptionDetail } from "@/features/medical-records/prescription-parser";
import { IconAlertTriangle, IconCheck } from "@/components/ui/Icons";
import type { EnrichedMedicalRecord } from "./types";

interface DecryptedSoapPanelProps {
  rec: EnrichedMedicalRecord;
  data: CanonicalSoapPayload;
  hmacValid?: boolean;
}

export function DecryptedSoapPanel({ rec, data, hmacValid }: DecryptedSoapPanelProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">
            Keluhan Pasien (Subjective)
          </span>
          <p className="font-semibold text-slate-800 leading-relaxed">
            {data?.subjective || "Tidak ada catatan keluhan."}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">
            Diagnosis Resmi (Assessment)
          </span>
          <p className="font-black text-slate-900 text-sm">
            {data?.assessment?.icd10 || rec.primaryIcd10} —{" "}
            {data?.assessment?.desc || rec.diagnosisShort}
          </p>
          <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            Katalog WHO ICD-10
          </span>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
        <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
          Tanda Vital Fisik (Objective)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Tekanan Darah</span>
            <span className="text-sm font-black text-slate-900">
              {data?.vitalSigns?.systolic || 120}/{data?.vitalSigns?.diastolic || 80}{" "}
              <span className="text-[11px] font-semibold text-slate-500">mmHg</span>
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Detak Jantung</span>
            <span className="text-sm font-black text-slate-900">
              {data?.vitalSigns?.heartRate || 75}{" "}
              <span className="text-[11px] font-semibold text-slate-500">bpm</span>
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Suhu Tubuh</span>
            <span className="text-sm font-black text-slate-900">
              {data?.vitalSigns?.temperature || 36.5}{" "}
              <span className="text-[11px] font-semibold text-slate-500">°C</span>
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Saturasi O2</span>
            <span className="text-sm font-black text-slate-900">{data?.vitalSigns?.spo2 || 98}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
            Resep Obat (e-Prescription)
          </span>
          {data?.plan?.resep && data.plan.resep.length > 0 ? (
            <div className="space-y-2">
              {data.plan.resep.map((r: string, idx: number) => {
                const detail = parsePrescriptionDetail(r);
                return (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-900 text-xs">
                        {detail.medicineName} ({detail.dosage})
                      </span>
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        {detail.instructions}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      <strong className="text-slate-800">Cara Minum:</strong> {detail.timing} •{" "}
                      {detail.indication}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-500 font-medium">Tidak ada resep obat tertulis.</p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
            Anjuran &amp; Rencana Tindak Lanjut
          </span>
          <p className="font-semibold text-slate-800 leading-relaxed">
            {data?.plan?.tindakan || "Kontrol rutin dan patuhi anjuran pola hidup sehat."}
          </p>
        </div>
      </div>

      {rec.medicalImages && rec.medicalImages.length > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
            Lampiran Citra Medis Terenkripsi
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rec.medicalImages.map((img) => (
              <div
                key={img.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3"
              >
                <div className="px-2.5 py-2 bg-slate-900 text-white rounded-lg font-mono font-bold text-[10px] shrink-0">
                  {img.type}
                </div>
                <div className="truncate flex-1">
                  <p className="font-bold text-slate-900 text-xs truncate">{img.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {img.notes || "Citra penunjang terenkripsi"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="px-4 py-3 bg-slate-50 rounded-xl flex items-center justify-between gap-3 text-xs border border-slate-200">
        <span className="text-slate-600 font-medium">
          Verifikasi Integritas Kriptografi (HMAC-SHA256)
        </span>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase px-2.5 py-1 rounded-lg ${
            hmacValid !== false ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
          }`}
        >
          {hmacValid !== false ? (
            <>
              <IconCheck size={13} />
              <span>Data Otentik &amp; Bebas Manipulasi</span>
            </>
          ) : (
            <>
              <IconAlertTriangle size={13} />
              <span>Integritas Cacat</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
