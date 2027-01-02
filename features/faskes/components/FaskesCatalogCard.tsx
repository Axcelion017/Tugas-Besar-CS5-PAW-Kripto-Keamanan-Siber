"use client";

import React from "react";
import Link from "next/link";
import { IconAlertTriangle, IconCheck, IconStethoscope } from "@/components/ui/Icons";
import type { FaskesPublikItem } from "@/lib/layanan/faskes";

export interface FaskesCatalogItem extends FaskesPublikItem {
  tipeLabel: string;
}

interface FaskesCatalogCardProps {
  faskes: FaskesCatalogItem;
}

export function FaskesCatalogCard({ faskes: f }: FaskesCatalogCardProps) {
  const doctorCount = f.doctors?.length || 0;
  const isActive = f.status === "ACTIVE";

  return (
    <article
      className={`p-6 rounded-3xl bg-white border transition shadow-sm hover:shadow-md flex flex-col justify-between gap-5 ${
        !isActive ? "border-red-300 bg-red-50/20" : "border-slate-200"
      }`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                {f.tipeLabel}
              </span>
              <span className="text-[11px] font-mono text-slate-500">{f.kodeFaskes}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 mt-1.5 leading-snug">{f.nama}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {f.alamat}, <strong className="text-slate-800">{f.kota}</strong>
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-1 rounded-full border shrink-0 ${
              isActive
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-100 text-red-800 border-red-300"
            }`}
          >
            {isActive ? <IconCheck size={12} /> : <IconAlertTriangle size={12} />}
            <span>{isActive ? "Aktif" : "Karantina"}</span>
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconStethoscope size={16} className="text-emerald-700 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">
                {doctorCount} Dokter Praktik Tersedia
              </p>
              {f.doctors && f.doctors.length > 0 && (
                <p className="text-[11px] text-slate-500 truncate">
                  {f.doctors.map((d) => d.name).join(" • ")}
                </p>
              )}
            </div>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-600 shrink-0">
            {f.kontak}
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {f.spesialisasiList.map((sp) => (
              <span
                key={sp}
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700"
              >
                {sp}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {f.kategoriPenyakit.map((kp) => (
              <span
                key={kp}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200/80"
              >
                #{kp}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold text-slate-500">
          {isActive ? "Kuota & jadwal real-time" : "Akses diblokir sementara"}
        </span>

        {isActive ? (
          <Link
            href={`/pasien/faskes/${f.id}`}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold transition shadow-xs"
          >
            Lihat Dokter &amp; Booking →
          </Link>
        ) : (
          <span className="text-xs font-bold text-red-700">Booking Diblokir (Kill-Switch)</span>
        )}
      </div>
    </article>
  );
}
