"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import { getDoctorCalendarScheduleServerAction } from "@/lib/actions/clinical";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  buildDynamicWeekDays,
  computeNearestWeekOffset,
  type WeeklyAppointment,
} from "./weekly-schedule-utils";
import { WeeklyScheduleGrid } from "./WeeklyScheduleGrid";

export function WeeklyScheduleWorkspace() {
  const router = useRouter();
  const [session, setSession] = useState<UserSession | null>(null);
  const [appointments, setAppointments] = useState<WeeklyAppointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedFaskes, setSelectedFaskes] = useState("ALL");
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadSchedule() {
      const s = getUserSession();
      if (!s) {
        if (active) setIsLoading(false);
        return;
      }
      if (active) setSession(s);

      try {
        const res = await getDoctorCalendarScheduleServerAction(s.id);
        if (!active) return;
        if (res.success && Array.isArray(res.appointments)) {
          setAppointments(res.appointments);
        } else {
          setAppointments([]);
        }
      } catch (err) {
        console.warn("Failed fetching calendar:", err);
        if (active) setAppointments([]);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    const timer = setTimeout(() => {
      void loadSchedule();
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const availableFaskes = useMemo(() => {
    const set = new Set<string>();
    for (const apt of appointments) {
      if (apt.faskesName) set.add(apt.faskesName);
    }
    return Array.from(set).sort();
  }, [appointments]);

  const filteredAppointments = appointments.filter((apt) => {
    if (selectedFaskes === "ALL") return true;
    return apt.faskesName === selectedFaskes;
  });

  const weekDays = buildDynamicWeekDays(weekOffset);
  const weekDateSet = new Set(weekDays.map((d) => d.dateStr));
  const weekAppointmentsCount = filteredAppointments.filter((a) =>
    weekDateSet.has(a.tanggal.slice(0, 10))
  ).length;

  const weekStartLabel = weekDays[0].dateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
  const weekEndLabel = weekDays[6].dateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const jumpToNearestScheduledWeek = () => {
    if (filteredAppointments.length === 0) return;
    const offset = computeNearestWeekOffset(filteredAppointments[0].tanggal);
    if (offset !== null) setWeekOffset(offset);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Stasiun Nakes", href: "/nakes" },
              { label: "Jadwal Praktik Mingguan" },
            ]}
          />
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-1">
            Jadwal Praktik Dokter Berbasis Kalender Mingguan
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Sinkron 100% dengan PostgreSQL dan{" "}
            <Link href="/nakes" className="text-emerald-700 font-bold hover:underline">
              Jadwal Hari Ini di Stasiun Nakes →
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded-xl p-1 text-xs">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="px-2.5 py-1.5 rounded-lg font-bold text-slate-700 hover:bg-white cursor-pointer"
            >
              ← Minggu Lalu
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                weekOffset === 0
                  ? "bg-white text-emerald-800 shadow-2xs"
                  : "text-emerald-800 hover:bg-white"
              }`}
            >
              Minggu Ini
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="px-2.5 py-1.5 rounded-lg font-bold text-slate-700 hover:bg-white cursor-pointer"
            >
              Berikutnya →
            </button>
          </div>
          <label htmlFor="faskes-filter" className="text-xs font-bold text-slate-600">
            Rumah Sakit:
          </label>
          <select
            id="faskes-filter"
            value={selectedFaskes}
            onChange={(e) => setSelectedFaskes(e.target.value)}
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-bold bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            <option value="ALL">Semua Rumah Sakit Praktik ({appointments.length})</option>
            {availableFaskes.map((nama) => (
              <option key={nama} value={nama}>
                {nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!isLoading && weekAppointmentsCount === 0 && filteredAppointments.length > 0 && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <p className="text-blue-900 font-semibold">
            Tidak ada jadwal pada pekan {weekStartLabel} – {weekEndLabel}, namun terdapat{" "}
            <strong>{filteredAppointments.length} jadwal</strong> pada pekan lain.
          </p>
          <button
            type="button"
            onClick={jumpToNearestScheduledWeek}
            className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-black uppercase text-[11px] cursor-pointer shrink-0"
          >
            Lompat ke Pekan Jadwal Terdekat →
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-xs bg-white p-4 rounded-3xl border border-slate-200 shadow-xs">
        <span className="font-bold text-slate-600 uppercase text-[10px]">
          Skala Prioritas Triase Pasien:
        </span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
          <span className="font-bold text-red-900 text-[11px]">
            P1 • MERAH (Gawat Darurat Segera)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="font-bold text-amber-900 text-[11px]">
            P2 • KUNING (Mendesak / Gejala Akut)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
          <span className="font-bold text-emerald-900 text-[11px]">
            P3 • HIJAU (Non-Urgent / Rawat Jalan)
          </span>
        </div>
      </div>

      <WeeklyScheduleGrid
        doctorName={session?.name || "Dokter DPJP"}
        weekStartLabel={weekStartLabel}
        weekEndLabel={weekEndLabel}
        weekAppointmentsCount={weekAppointmentsCount}
        weekDays={weekDays}
        appointments={filteredAppointments}
        isLoading={isLoading}
        onOpenExam={(appointmentId) => router.push(`/nakes/periksa/${appointmentId}`)}
      />
    </div>
  );
}
