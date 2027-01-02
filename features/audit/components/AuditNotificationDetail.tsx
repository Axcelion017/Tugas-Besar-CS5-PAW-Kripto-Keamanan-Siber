"use client";

import React from "react";
import Link from "next/link";
import { IconCheck, IconEye, IconShield } from "@/components/ui/Icons";
import type { PatientNotification } from "./audit-utils";

interface AuditNotificationDetailProps {
  detailPaneRef: React.RefObject<HTMLDivElement | null>;
  selectedNotif: PatientNotification | null;
}

export function AuditNotificationDetail({
  detailPaneRef,
  selectedNotif,
}: AuditNotificationDetailProps) {
  return (
    <div
      ref={detailPaneRef}
      className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
    >
      {selectedNotif ? (
        <div className="space-y-6">
          <div className="border-b border-slate-100 pb-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                  selectedNotif.severity === "WARN"
                    ? "bg-amber-100 text-amber-900 border-amber-300"
                    : "bg-emerald-100 text-emerald-900 border-emerald-300"
                }`}
              >
                {selectedNotif.severity === "WARN"
                  ? "Peringatan Keamanan Sistem"
                  : "Aktivitas Terverifikasi Sah"}
              </span>
              <span className="text-xs text-slate-500 font-mono font-medium">
                {selectedNotif.timestamp}
              </span>
            </div>

            <h2 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
              {selectedNotif.actionTitle}
            </h2>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-slate-500 uppercase font-bold block text-[11px]">
                  Pelaku Akses (Aktor)
                </span>
                <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedNotif.senderName}</p>
                <p className="text-slate-600 font-medium">
                  Peran: <strong className="text-slate-800">{selectedNotif.senderRole}</strong>
                </p>
              </div>

              <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                <span className="text-slate-500 uppercase font-bold block text-[11px]">
                  Target Berkas
                </span>
                <span className="font-mono text-slate-800 font-bold block text-xs mt-0.5 break-all">
                  {selectedNotif.targetDoc}
                </span>
                <span className="text-emerald-700 font-bold inline-flex items-center gap-1 mt-1">
                  <IconCheck className="w-3.5 h-3.5" />
                  Tercatat di Jejak Audit Kemenkes
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Uraian Kejadian
            </h3>
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm leading-relaxed space-y-3">
              <p>{selectedNotif.message}</p>
              <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                Berdasarkan <strong>UU Pelindungan Data Pribadi (UU PDP No. 27/2022)</strong>, Anda
                berhak mengetahui setiap pihak yang memproses rekam medis Anda serta mencabut izin
                akses kapan saja.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                <IconShield className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Ingin membatasi atau mencabut akses ini?
                </h4>
                <p className="text-xs text-slate-600">
                  Hentikan hak akses dokter atau faskes secara instan lewat 1-Click Revoke.
                </p>
              </div>
            </div>

            <Link
              href="/pasien/consent"
              className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white text-xs font-black uppercase tracking-wider rounded-xl transition text-center whitespace-nowrap shadow-xs"
            >
              Kelola Izin Akses →
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-slate-500 space-y-2">
          <IconEye className="w-8 h-8 mx-auto opacity-50" />
          <p className="text-sm font-semibold">
            Pilih salah satu pesan di kotak masuk untuk melihat rincian aktivitas.
          </p>
        </div>
      )}
    </div>
  );
}
