"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import type { Appointment } from "@/lib/types";
import { SkeletonDisruptionNotice, DashboardSkeleton } from "@/components/ui/Skeleton";
import { WalkInAdmisiSchema } from "@/lib/validations/triage";
import {
  getAppointmentsServerAction,
  checkInAppointmentServerAction,
  createWalkInAppointmentServerAction,
} from "@/lib/actions/appointment";
import { AdmissionQueueTable } from "./AdmissionQueueTable";
import { WalkInRegistrationModal } from "./WalkInRegistrationModal";

interface RawAppointmentRow {
  id: string;
  patientId: string;
  patient?: { name?: string; nik?: string };
  faskesId: string;
  faskes?: { nama?: string };
  doctorId: string;
  doctor?: { name?: string };
  poli: string;
  tanggal: string;
  jam: string;
  keluhanAwal: string;
  status: string;
  consentActive?: boolean;
  checkInTime?: string | null;
}

export function StafAdmissionWorkspace() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingWalkIn, setIsSubmittingWalkIn] = useState(false);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInNik, setWalkInNik] = useState("");
  const [walkInKeluhan, setWalkInKeluhan] = useState("");
  const [walkInPoli, setWalkInPoli] = useState("Poli Penyakit Dalam");
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walkInError, setWalkInError] = useState<string | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const loadAppointmentsFromDb = useCallback(async () => {
    try {
      const res = await getAppointmentsServerAction();
      if (res.success && Array.isArray(res.data)) {
        const mapped: Appointment[] = (res.data as unknown as RawAppointmentRow[]).map((a) => ({
          id: a.id,
          pasienId: a.patientId,
          pasienNama: a.patient?.name || "Pasien Terdaftar",
          pasienNik: a.patient?.nik || "-",
          faskesId: a.faskesId,
          faskesNama: a.faskes?.nama || "RSUP Dr. Sardjito",
          dokterId: a.doctorId,
          dokterNama: a.doctor?.name || "Dokter DPJP",
          poli: a.poli,
          tanggal: new Date(a.tanggal).toISOString().split("T")[0],
          jam: a.jam,
          keluhanAwal: a.keluhanAwal,
          status: (a.status as Appointment["status"]) || "PENDING_ARRIVAL",
          consentActive: !!a.consentActive,
          checkInTime: a.checkInTime
            ? new Date(a.checkInTime).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              }) + " WIB"
            : undefined,
        }));
        setAppointments(mapped);
      }
    } catch (err) {
      console.warn("Gagal memuat daftar antrean loket dari PostgreSQL:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const mode = localStorage.getItem("resilio_network_mode");
      setIsOfflineMode(mode === "offline");
      const s = getUserSession();
      if (s) setSession(s);
      void loadAppointmentsFromDb();
    }, 0);

    const checkOffline = () => {
      const mode = localStorage.getItem("resilio_network_mode");
      setIsOfflineMode(mode === "offline");
    };
    window.addEventListener("storage", checkOffline);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", checkOffline);
    };
  }, [loadAppointmentsFromDb]);

  const handleCheckIn = async (aptId: string) => {
    setErrorMsg(null);
    setNotif(null);
    setCheckingInId(aptId);

    try {
      const res = await checkInAppointmentServerAction(aptId);
      if (!res.success) {
        setErrorMsg(res.message || "Gagal melakukan check-in pasien.");
        return;
      }

      setNotif(res.message || `Pasien ${aptId} berhasil check-in dan diarahkan ke Ruang Triase.`);
      await loadAppointmentsFromDb();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat check-in pasien.");
    } finally {
      setCheckingInId(null);
    }
  };

  const handleRegisterWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setWalkInError(null);
    setErrorMsg(null);
    const cleanNik = walkInNik.trim();

    const validation = WalkInAdmisiSchema.safeParse({
      nik: cleanNik,
      keluhan: walkInKeluhan,
      poli: walkInPoli,
    });

    if (!validation.success) {
      setWalkInError(validation.error.issues[0]?.message || "Data pendaftaran walk-in tidak valid.");
      return;
    }

    setIsSubmittingWalkIn(true);
    try {
      const res = await createWalkInAppointmentServerAction({
        nik: cleanNik,
        keluhan: walkInKeluhan,
        poli: walkInPoli,
      });

      if (!res.success) {
        setWalkInError(res.message || "Gagal mendaftarkan pasien walk-in ke PostgreSQL.");
        return;
      }

      setShowWalkInModal(false);
      setWalkInNik("");
      setWalkInKeluhan("");
      setNotif(res.message || "Pasien walk-in berhasil didaftarkan ke Loket Triase.");
      await loadAppointmentsFromDb();
    } catch {
      setWalkInError("Terjadi kendala koneksi saat mendaftarkan pasien walk-in.");
    } finally {
      setIsSubmittingWalkIn(false);
    }
  };

  if (isLoading || !session) {
    return (
      <DashboardSkeleton noticeText="Memuat antrean loket admisi dari basis data PostgreSQL..." />
    );
  }

  const pendingCheckIn = appointments.filter(
    (a) => a.status === "PENDING_ARRIVAL" || a.status === "WAITING"
  );
  const waitingTriage = appointments.filter((a) => a.status === "WAITING_TRIAGE");
  const waitingDoctor = appointments.filter(
    (a) =>
      a.status === "WAITING_DOCTOR" ||
      a.status === "IN_EXAMINATION" ||
      a.status === "IN_PROGRESS"
  );

  return (
    <div className="space-y-6">
      {isOfflineMode && (
        <SkeletonDisruptionNotice message="Terdeteksi gangguan jaringan: Pendaftaran antrean loket dan triase berjalan dalam mode lokal terproteksi." />
      )}

      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700">
              Meja Layanan Admisi &amp; Triase Pasien (UR-S01)
            </span>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              {session.posisiStaf || "Perawat Triase"}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-1">
            {session.name}
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            {session.faskesName || "RSUP Dr. Sardjito"} • Gerbang Validasi Kedatangan &amp; Triase
            Awal (PostgreSQL)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowWalkInModal(true)}
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer"
          >
            + Daftarkan Pasien Walk-in (Loket)
          </button>
          <Link
            href="/staf/triase"
            className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition"
          >
            Pemeriksaan Triase →
          </Link>
        </div>
      </div>

      {notif && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold"
        >
          {notif}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs font-bold"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-[10px] font-black uppercase text-blue-600 tracking-wider">
            Booking Menunggu Check-in
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">{pendingCheckIn.length}</p>
          <span className="text-[11px] text-slate-500">Pasien belum tiba di faskes</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-xs">
          <p className="text-[10px] font-black uppercase text-amber-700 tracking-wider">
            Menunggu Triase Keperawatan
          </p>
          <p className="text-2xl font-black text-amber-800 mt-1">{waitingTriage.length}</p>
          <span className="text-[11px] text-amber-700 font-semibold">
            Siap diukur tensi &amp; keluhan awal
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-xs">
          <p className="text-[10px] font-black uppercase text-emerald-700 tracking-wider">
            Menunggu / Diperiksa Dokter
          </p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{waitingDoctor.length}</p>
          <span className="text-[11px] text-emerald-700">Di ruang poli dokter (DPJP)</span>
        </div>
      </div>

      <AdmissionQueueTable
        appointments={appointments}
        checkingInId={checkingInId}
        onCheckIn={handleCheckIn}
      />

      <WalkInRegistrationModal
        open={showWalkInModal}
        walkInNik={walkInNik}
        walkInPoli={walkInPoli}
        walkInKeluhan={walkInKeluhan}
        walkInError={walkInError}
        isSubmitting={isSubmittingWalkIn}
        onChangeNik={setWalkInNik}
        onChangePoli={setWalkInPoli}
        onChangeKeluhan={setWalkInKeluhan}
        onClose={() => setShowWalkInModal(false)}
        onSubmit={handleRegisterWalkIn}
      />
    </div>
  );
}
