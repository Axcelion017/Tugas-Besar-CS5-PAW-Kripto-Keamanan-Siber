"use client";

import React from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ui/Modal";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { IconBuilding } from "@/components/ui/Icons";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { usePatientBooking } from "./usePatientBooking";
import { BookingFormCard } from "./BookingFormCard";
import { BookingTicketList } from "./BookingTicketList";

export function PatientBookingWorkspace() {
  const b = usePatientBooking();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Portal Pasien", href: "/pasien" },
              { label: "Booking Pemeriksaan" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Pemesanan Jadwal Konsultasi & Tiket Antrean
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-0.5">
            Pesan jadwal dokter, dapatkan PIN persetujuan 6-digit untuk loket admisi, dan atur izin akses medis Anda dalam satu langkah.
          </p>
        </div>

        <Link
          href="/pasien/faskes"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold shadow-2xs transition self-start md:self-auto"
        >
          <IconBuilding size={15} className="text-slate-600" />
          <span>Jelajahi Direktori Faskes</span>
        </Link>
      </div>

      {b.requestedFaskesNotFound && b.currentFaskes && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-between gap-3"
        >
          <span>
            Faskes &quot;{b.requestedFaskesParam}&quot; tidak terdaftar. Dialihkan ke faskes resmi:{" "}
            {b.currentFaskes.nama}.
          </span>
          <span className="text-[10px] font-mono uppercase bg-amber-200 px-2 py-0.5 rounded shrink-0">
            Dialihkan
          </span>
        </div>
      )}

      {b.isSelectedFaskesQuarantined && b.currentFaskes && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs font-bold"
        >
          Faskes Sedang Dikarantina: {b.currentFaskes.nama} sedang dibatasi sementara oleh Admin
          Regulator. Silakan pilih fasilitas kesehatan aktif lainnya.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <BookingFormCard
          todayIso={b.todayIso}
          faskesList={b.faskesList}
          faskesId={b.faskesId}
          dokterId={b.dokterId}
          currentFaskes={b.currentFaskes}
          availableDoctors={b.availableDoctors}
          currentDoctor={b.currentDoctor}
          tanggal={b.tanggal}
          jam={b.jam}
          keluhanAwal={b.keluhanAwal}
          autoConsent={b.autoConsent}
          isSubmitting={b.isSubmitting}
          isSelectedFaskesQuarantined={b.isSelectedFaskesQuarantined}
          onFaskesChange={b.handleFaskesChange}
          onDokterChange={b.setDokterId}
          onTanggalChange={b.setTanggal}
          onJamChange={b.setJam}
          onKeluhanChange={b.setKeluhanAwal}
          onAutoConsentChange={b.setAutoConsent}
          onSubmit={b.handleBookingSubmit}
        />

        <BookingTicketList
          todayIso={b.todayIso}
          isLoading={b.isLoading}
          appointments={b.appointments}
          aptFilter={b.aptFilter}
          editingAptId={b.editingAptId}
          rescheduleDate={b.rescheduleDate}
          rescheduleJam={b.rescheduleJam}
          rescheduleFieldErrors={b.rescheduleFieldErrors}
          onFilterChange={b.setAptFilter}
          onStartEdit={(a) => {
            b.setEditingAptId(a.id);
            b.setRescheduleDate(a.tanggal);
            b.setRescheduleJam(a.jam);
          }}
          onCancelEdit={() => {
            b.setEditingAptId(null);
            b.setRescheduleFieldErrors({});
          }}
          onRescheduleDateChange={b.setRescheduleDate}
          onRescheduleJamChange={b.setRescheduleJam}
          onSaveReschedule={(id) => void b.handleSaveReschedule(id)}
          onRequestCancel={b.setPendingCancelAptId}
          onCopyPin={(pin) => {
            if (typeof navigator !== "undefined" && navigator.clipboard) {
              void navigator.clipboard.writeText(pin);
              b.setNotification(`PIN ${pin} disalin ke papan klip.`);
            }
          }}
        />
      </div>

      <ConfirmModal
        isOpen={Boolean(b.pendingCancelAptId)}
        onClose={() => b.setPendingCancelAptId(null)}
        onConfirm={() => void b.confirmCancelAppointment()}
        title="Batalkan Tiket Antrean?"
        description={`Tiket antrean ${b.pendingCancelAptId || ""} akan dibatalkan dan dihapus permanen dari daftar kunjungan Anda.`}
        confirmLabel="Ya, Batalkan Antrean"
        tone="danger"
        isBusy={b.isCancelling}
      />

      <ToastBanner
        message={b.errorMsg || b.notification}
        type={b.errorMsg ? "error" : "success"}
        onDismiss={() => {
          b.setErrorMsg(null);
          b.setNotification(null);
        }}
      />
    </div>
  );
}
