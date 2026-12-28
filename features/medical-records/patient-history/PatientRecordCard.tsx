"use client";

import React from "react";
import Link from "next/link";
import type { CanonicalSoapPayload } from "@/features/medical-records/crypto-service";
import {
  IconAlertTriangle,
  IconCheck,
  IconLock,
  IconStethoscope,
  IconUnlock,
  IconUsers,
} from "@/components/ui/Icons";
import type { EnrichedMedicalRecord } from "./types";
import { DecryptedSoapPanel } from "./DecryptedSoapPanel";

interface PatientRecordCardProps {
  rec: EnrichedMedicalRecord;
  decryptedData?: CanonicalSoapPayload;
  hmacValid?: boolean;
  decryptError?: string;
  onDecrypt: (rec: EnrichedMedicalRecord) => void;
}

export function PatientRecordCard({
  rec,
  decryptedData,
  hmacValid,
  decryptError,
  onDecrypt,
}: PatientRecordCardProps) {
  const isDecrypted = Boolean(decryptedData);

  return (
    <article className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
      <div className="p-5 sm:p-6 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-slate-900 text-white">
              {rec.recordId}
            </span>
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
              ICD-10: {rec.primaryIcd10}
            </span>
            <span
              className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                rec.version > 1
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              v{rec.version} {rec.version > 1 ? "Addendum" : "Dokumen Utama"}
            </span>
            <span className="text-xs font-medium text-slate-500">{rec.timestamp}</span>
          </div>

          <h2 className="text-lg font-black text-slate-900 tracking-tight">{rec.diagnosisShort}</h2>
          <p className="text-xs font-semibold text-slate-600">
            {rec.faskesNama}
            {rec.addendumReason && (
              <span className="text-amber-800 ml-2">• Alasan: {rec.addendumReason}</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {!isDecrypted ? (
            <button
              type="button"
              onClick={() => onDecrypt(rec)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <IconUnlock size={14} />
              <span>Dekripsi Berkas</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
              <IconCheck size={14} />
              <span>Terdekripsi</span>
            </span>
          )}

          <Link
            href={`/pasien/rekam-medis/${rec.recordId}`}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold transition text-center"
          >
            Detail &amp; Cetak A4 →
          </Link>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <IconStethoscope size={16} />
            </div>
            <div className="min-w-0 space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Dokter Penanggung Jawab (DPJP)
              </span>
              <p className="text-sm font-black text-slate-900 truncate">{rec.dokterNama}</p>
              <p className="text-xs font-semibold text-slate-600">{rec.dokterSpecialty}</p>
              <p className="text-[11px] font-mono text-slate-500 pt-1">
                STR: {rec.dokterStr} • SIP: {rec.dokterSip}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
              <IconUsers size={16} />
            </div>
            <div className="min-w-0 space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                Perawat Pelaksana Triase
              </span>
              <p className="text-sm font-black text-slate-900 truncate">{rec.perawatNama}</p>
              <p className="text-xs font-semibold text-slate-600">{rec.perawatPosisi}</p>
              <p className="text-[11px] text-slate-500 pt-1 line-clamp-1">{rec.tindakanStaf}</p>
            </div>
          </div>
        </div>

        {decryptError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs space-y-1"
          >
            <p className="font-black uppercase tracking-wider text-red-700 flex items-center gap-1.5">
              <IconAlertTriangle size={14} />
              <span>Prosedur Fail-Closed — Verifikasi Integritas Gagal</span>
            </p>
            <p className="font-semibold">{decryptError}</p>
            <p className="text-[11px] font-mono text-red-700">
              Insiden HMAC_MISMATCH telah dicatat ke audit keamanan. Konten medis diblokir.
            </p>
          </div>
        )}

        {!decryptedData ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <IconLock size={16} />
                </div>
                <div className="space-y-0.5">
                  <span className="font-bold text-slate-900 block">
                    Rekam Medis Terlindungi &amp; Asli
                  </span>
                  <p className="text-xs text-slate-600">
                    Catatan dokter, hasil pemeriksaan, dan resep obat Anda dijaga secara privat dan hanya dapat dibuka oleh Anda atau dokter berizin.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDecrypt(rec)}
                className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer transition shrink-0"
              >
                Buka Rincian Medis →
              </button>
            </div>

            <details className="pt-2.5 border-t border-slate-200 text-slate-600">
              <summary className="cursor-pointer font-bold text-[11px] text-slate-700 hover:text-slate-900">
                Lihat Bukti Kriptografi (Opsional — AES-256-GCM &amp; HMAC-SHA256)
              </summary>
              <div className="mt-2 p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] space-y-1 overflow-x-auto">
                <p className="truncate">
                  ID Berkas: {rec.recordId} (v{rec.version})
                </p>
                <p className="truncate">IV 96-bit: {rec.ivHex}</p>
                <p className="truncate">HMAC-SHA256: {rec.hmacDigest}</p>
              </div>
            </details>
          </div>
        ) : (
          <DecryptedSoapPanel rec={rec} data={decryptedData} hmacValid={hmacValid} />
        )}
      </div>
    </article>
  );
}
