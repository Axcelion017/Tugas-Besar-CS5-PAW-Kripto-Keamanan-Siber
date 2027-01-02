"use client";

import React from "react";
import { IconCalendar, IconShield } from "@/components/ui/Icons";
import { TIME_SLOTS, type DbDoctorOption, type DbFaskesOption } from "./booking-utils";

interface BookingFormCardProps {
  todayIso: string;
  faskesList: DbFaskesOption[];
  faskesId: string;
  dokterId: string;
  currentFaskes?: DbFaskesOption;
  availableDoctors: DbDoctorOption[];
  currentDoctor?: DbDoctorOption;
  tanggal: string;
  jam: string;
  keluhanAwal: string;
  autoConsent: boolean;
  isSubmitting: boolean;
  isSelectedFaskesQuarantined: boolean;
  onFaskesChange: (faskesId: string) => void;
  onDokterChange: (dokterId: string) => void;
  onTanggalChange: (tanggal: string) => void;
  onJamChange: (jam: string) => void;
  onKeluhanChange: (keluhan: string) => void;
  onAutoConsentChange: (checked: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function BookingFormCard({
  todayIso,
  faskesList,
  faskesId,
  dokterId,
  currentFaskes,
  availableDoctors,
  currentDoctor,
  tanggal,
  jam,
  keluhanAwal,
  autoConsent,
  isSubmitting,
  isSelectedFaskesQuarantined,
  onFaskesChange,
  onDokterChange,
  onTanggalChange,
  onJamChange,
  onKeluhanChange,
  onAutoConsentChange,
  onSubmit,
}: BookingFormCardProps) {
  return (
    <section className="lg:col-span-7 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <IconCalendar size={18} />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900">Formulir Antrean Online</h2>
            <p className="text-xs text-slate-500">
              Lengkapi 3 bagian berikut untuk menerbitkan tiket & PIN
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        {/* Langkah 1 */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center">
              1
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Pilih Fasilitas Kesehatan & Dokter
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="booking-faskes" className="block text-xs font-bold text-slate-600 mb-1.5">
                Fasilitas Kesehatan
              </label>
              <select
                id="booking-faskes"
                value={currentFaskes?.id || faskesId}
                onChange={(e) => onFaskesChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {faskesList.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nama} ({f.tipe}){f.status === "QUARANTINED" ? " [KARANTINA]" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="booking-dokter" className="block text-xs font-bold text-slate-600 mb-1.5">
                Dokter & Poliklinik
              </label>
              <select
                id="booking-dokter"
                value={currentDoctor?.id || dokterId}
                onChange={(e) => onDokterChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {availableDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialty}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Langkah 2 */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center">
              2
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Tentukan Tanggal & Sesi Jam
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-5">
              <label htmlFor="booking-tanggal" className="block text-xs font-bold text-slate-600 mb-1.5">
                Tanggal Kunjungan
              </label>
              <input
                id="booking-tanggal"
                type="date"
                required
                min={todayIso}
                value={tanggal}
                onChange={(e) => onTanggalChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-7">
              <span className="block text-xs font-bold text-slate-600 mb-1.5">
                Pilih Slot Jam Konsultasi
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {TIME_SLOTS.map((slot) => {
                  const active = jam === slot.value;
                  return (
                    <button
                      key={slot.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onJamChange(slot.value)}
                      className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer ${
                        active
                          ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block text-xs font-black">{slot.label}</span>
                      <span className={`block text-[10px] ${active ? "text-blue-100" : "text-slate-500"}`}>
                        {slot.period}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Langkah 3 */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center">
              3
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Keluhan Awal & Persetujuan Akses Medis
            </h3>
          </div>

          <div>
            <label htmlFor="booking-keluhan" className="block text-xs font-bold text-slate-600 mb-1.5">
              Keluhan atau Gejala yang Dirasakan *
            </label>
            <textarea
              id="booking-keluhan"
              required
              rows={3}
              value={keluhanAwal}
              onChange={(e) => onKeluhanChange(e.target.value)}
              placeholder="Contoh: Tekanan darah naik, sering sakit kepala di bagian belakang leher sejak 3 hari lalu..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoConsent}
                onChange={(e) => onAutoConsentChange(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-blue-600 rounded border-slate-300 shrink-0"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Aktifkan Izin Akses Medis Otomatis (UU PDP):</strong>{" "}
                Izinkan <strong>{currentDoctor?.name || "Dokter DPJP"}</strong> meninjau riwayat medis Anda selama kunjungan pada{" "}
                <strong>{tanggal}</strong>. Izin ini dapat Anda cabut kapan saja melalui menu <em>Izin Akses</em>.
              </span>
            </label>
          </div>
        </div>

        {currentFaskes && currentDoctor && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                Ringkasan Jadwal Pilihan
              </span>
              <p className="font-bold text-slate-900">
                {currentDoctor.name} • {currentFaskes.nama}
              </p>
              <p className="text-slate-600">
                {tanggal} pukul {jam} ({currentDoctor.specialty})
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full self-start sm:self-center shrink-0">
              <IconShield size={13} />
              <span>PIN 6-Digit Otomatis</span>
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isSelectedFaskesQuarantined || !currentDoctor}
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-600/20 transition cursor-pointer disabled:cursor-not-allowed"
        >
          {isSubmitting
            ? "Memproses Tiket Antrean..."
            : isSelectedFaskesQuarantined
            ? "Booking Diblokir (Faskes Karantina)"
            : "Konfirmasi Booking & Terbitkan Tiket"}
        </button>
      </form>
    </section>
  );
}
