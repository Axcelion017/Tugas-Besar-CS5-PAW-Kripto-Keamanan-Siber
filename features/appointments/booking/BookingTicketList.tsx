"use client";

import React from "react";
import type { Appointment } from "@/lib/types";
import { formatStatusLabel, TIME_SLOTS } from "./booking-utils";

interface BookingTicketListProps {
  todayIso: string;
  isLoading: boolean;
  appointments: Appointment[];
  aptFilter: "ACTIVE" | "COMPLETED" | "ALL";
  editingAptId: string | null;
  rescheduleDate: string;
  rescheduleJam: string;
  rescheduleFieldErrors: Record<string, string>;
  onFilterChange: (filter: "ACTIVE" | "COMPLETED" | "ALL") => void;
  onStartEdit: (apt: Appointment) => void;
  onCancelEdit: () => void;
  onRescheduleDateChange: (val: string) => void;
  onRescheduleJamChange: (val: string) => void;
  onSaveReschedule: (aptId: string) => void;
  onRequestCancel: (aptId: string) => void;
  onCopyPin: (pin: string) => void;
}

export function BookingTicketList({
  todayIso,
  isLoading,
  appointments,
  aptFilter,
  editingAptId,
  rescheduleDate,
  rescheduleJam,
  rescheduleFieldErrors,
  onFilterChange,
  onStartEdit,
  onCancelEdit,
  onRescheduleDateChange,
  onRescheduleJamChange,
  onSaveReschedule,
  onRequestCancel,
  onCopyPin,
}: BookingTicketListProps) {
  const activeAptsCount = appointments.filter((a) => a.status !== "COMPLETED").length;
  const completedAptsCount = appointments.filter((a) => a.status === "COMPLETED").length;
  const visibleAppointments = appointments.filter((a) => {
    if (aptFilter === "ACTIVE") return a.status !== "COMPLETED";
    if (aptFilter === "COMPLETED") return a.status === "COMPLETED";
    return true;
  });

  return (
    <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-slate-50/80 border-b border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-slate-900">Tiket Antrean Anda</h2>
          <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
            {appointments.length} Total
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFilterChange("ACTIVE")}
            className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              aptFilter === "ACTIVE"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            Aktif ({activeAptsCount})
          </button>
          <button
            type="button"
            onClick={() => onFilterChange("COMPLETED")}
            className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              aptFilter === "COMPLETED"
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            Selesai ({completedAptsCount})
          </button>
          <button
            type="button"
            onClick={() => onFilterChange("ALL")}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              aptFilter === "ALL"
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            Semua
          </button>
        </div>
      </div>

      <div className="max-h-[620px] overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <p className="text-xs text-slate-500 text-center py-8 font-medium">
            Memuat daftar antrean Anda...
          </p>
        ) : visibleAppointments.length === 0 ? (
          <div className="text-center py-10 px-4 space-y-1">
            <p className="text-xs font-bold text-slate-700">
              Belum ada tiket antrean pada tab ini.
            </p>
            <p className="text-xs text-slate-500">
              Isi formulir di sebelah kiri untuk membuat jadwal pemeriksaan baru.
            </p>
          </div>
        ) : (
          visibleAppointments.map((a) => {
            const statusInfo = formatStatusLabel(a.status);
            return (
              <div
                key={a.id}
                className={`p-4 rounded-2xl bg-slate-50/70 border border-slate-200 border-l-4 ${statusInfo.borderClass} space-y-2.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-slate-600">{a.id}</span>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${statusInfo.badgeClass}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <p className="text-sm font-black text-slate-900">{a.dokterNama}</p>
                  <p className="text-xs text-slate-600">
                    {a.poli} • {a.faskesNama}
                  </p>
                  <p className="text-xs font-bold text-blue-700 pt-1">
                    {a.tanggal} • {a.jam}
                  </p>
                </div>

                {a.consentPin && a.status !== "COMPLETED" && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-emerald-700">
                        PIN Persetujuan DPJP (Tunjukkan di Loket)
                      </span>
                      <span className="font-mono text-sm font-black tracking-widest text-emerald-950">
                        {a.consentPin}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCopyPin(a.consentPin || "")}
                      className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-bold cursor-pointer transition"
                    >
                      Salin
                    </button>
                  </div>
                )}

                {editingAptId === a.id ? (
                  <div className="pt-2.5 border-t border-slate-200 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor={`reschedule-date-${a.id}`} className="sr-only">
                          Tanggal jadwal ulang
                        </label>
                        <input
                          id={`reschedule-date-${a.id}`}
                          type="date"
                          min={todayIso}
                          aria-invalid={Boolean(rescheduleFieldErrors.tanggal)}
                          value={rescheduleDate}
                          onChange={(e) => onRescheduleDateChange(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        />
                        {rescheduleFieldErrors.tanggal && (
                          <p role="alert" className="text-[11px] font-semibold text-red-700 mt-1">
                            {rescheduleFieldErrors.tanggal}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor={`reschedule-jam-${a.id}`} className="sr-only">
                          Jam jadwal ulang
                        </label>
                        <select
                          id={`reschedule-jam-${a.id}`}
                          aria-invalid={Boolean(rescheduleFieldErrors.jam)}
                          value={rescheduleJam}
                          onChange={(e) => onRescheduleJamChange(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot.value} value={slot.value}>
                              {slot.value}
                            </option>
                          ))}
                        </select>
                        {rescheduleFieldErrors.jam && (
                          <p role="alert" className="text-[11px] font-semibold text-red-700 mt-1">
                            {rescheduleFieldErrors.jam}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSaveReschedule(a.id)}
                        className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Simpan Jadwal
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEdit}
                        className="flex-1 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  a.status !== "COMPLETED" && (
                    <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {a.consentActive ? "Auto-Consent Aktif" : "Izin Manual"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartEdit(a)}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold border border-slate-300 transition cursor-pointer"
                        >
                          Ubah Jadwal
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestCancel(a.id)}
                          className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold border border-red-200 transition cursor-pointer"
                        >
                          Batalkan
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
