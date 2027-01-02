"use client";

import React from "react";
import { IconShield } from "@/components/ui/Icons";
import { CATEGORY_OPTIONS, type TicketCategory } from "./ticket-constants";

interface PatientTicketFormProps {
  kategori: TicketCategory;
  judul: string;
  deskripsi: string;
  isSubmitting: boolean;
  onKategoriChange: (cat: TicketCategory) => void;
  onJudulChange: (val: string) => void;
  onDeskripsiChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PatientTicketForm({
  kategori,
  judul,
  deskripsi,
  isSubmitting,
  onKategoriChange,
  onJudulChange,
  onDeskripsiChange,
  onSubmit,
}: PatientTicketFormProps) {
  return (
    <section className="lg:col-span-6 bg-white p-6 md:p-7 rounded-3xl border border-slate-200 shadow-sm space-y-5">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-base font-black text-slate-900">Buat Tiket Laporan Baru</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Pilih kategori yang paling sesuai agar tim regulator dapat menindaklanjuti lebih cepat.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <span className="block text-xs font-bold text-slate-600 uppercase mb-2">
            Kategori Kendala
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CATEGORY_OPTIONS.map((opt) => {
              const IconComp = opt.icon;
              const active = kategori === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSubmitting}
                  aria-pressed={active}
                  onClick={() => onKategoriChange(opt.id)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                    active
                      ? "bg-blue-50/80 border-blue-500 text-blue-950"
                      : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <IconComp
                    size={16}
                    className={`mt-0.5 shrink-0 ${active ? "text-blue-700" : "text-slate-500"}`}
                  />
                  <div className="min-w-0">
                    <span className="block text-xs font-black">{opt.label}</span>
                    <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                      {opt.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="ticket-judul"
            className="block text-xs font-bold text-slate-600 uppercase mb-1.5"
          >
            Judul Singkat Laporan *
          </label>
          <input
            id="ticket-judul"
            type="text"
            required
            disabled={isSubmitting}
            value={judul}
            onChange={(e) => onJudulChange(e.target.value)}
            placeholder="Contoh: Kesalahan ejaan nama pada profil atau rekam medis gagal dibuka"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="ticket-deskripsi"
              className="block text-xs font-bold text-slate-600 uppercase"
            >
              Kronologi & Detail Masalah *
            </label>
            <span className="text-[11px] font-mono text-slate-500">{deskripsi.length} karakter</span>
          </div>
          <textarea
            id="ticket-deskripsi"
            required
            rows={4}
            disabled={isSubmitting}
            value={deskripsi}
            onChange={(e) => onDeskripsiChange(e.target.value)}
            placeholder="Jelaskan secara singkat kapan kendala terjadi, nama faskes terkait, dan pesan galat yang muncul..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <IconShield size={16} className="text-slate-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-slate-800">Privasi Terjaga (UU PDP):</strong> Tiket kendala
            hanya memuat informasi teknis dan terpisah sepenuhnya dari isi rekam medis terenkripsi
            Anda.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-600/20 transition cursor-pointer"
        >
          {isSubmitting ? "Mengirim Laporan..." : "Kirim Tiket Laporan ke Admin"}
        </button>
      </form>
    </section>
  );
}
