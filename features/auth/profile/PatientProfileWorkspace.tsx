"use client";

import React from "react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { FamilyMemberManager } from "@/features/auth/FamilyMemberManager";
import { IconFileText, IconShield, IconUsers } from "@/components/ui/Icons";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { usePatientProfile } from "./usePatientProfile";
import { PatientMandiriTab } from "./PatientMandiriTab";
import { PatientKycTab } from "./PatientKycTab";

export function PatientProfileWorkspace() {
  const p = usePatientProfile();

  if (p.isLoading || !p.session) {
    return <DashboardSkeleton noticeText="Memuat data profil & anggota keluarga..." />;
  }

  const isVerified = p.statusKyc === "VERIFIED";

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Portal Pasien", href: "/pasien" },
          { label: "Profil, Anggota Keluarga & e-KYC" },
        ]}
      />

      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              {p.mrn || "MRN-2026-0000"}
            </span>
            <span className="text-xs font-bold text-slate-500">
              {p.familyMembers.length} Anggota Keluarga Terdaftar
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {p.namaKtp || p.session.name}
          </h1>
          <p className="text-xs text-slate-600 font-medium">
            Kelola biodata pemilik akun, perbarui profil anggota keluarga tanggungan (Family Proxy),
            dan status verifikasi e-KYC.
          </p>
        </div>

        <div className="shrink-0">
          {isVerified ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              e-KYC Terverifikasi
            </span>
          ) : p.statusKyc === "REJECTED" ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-red-50 text-red-800 border border-red-200 rounded-2xl text-xs font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              e-KYC Ditolak
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-2xl text-xs font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" />
              Menunggu Verifikasi
            </span>
          )}
        </div>
      </div>

      {p.statusKyc === "REJECTED" && p.rejectionReason && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs font-bold"
        >
          Alasan Penolakan e-KYC Sebelumnya: {p.rejectionReason}
        </div>
      )}

      <div
        role="tablist"
        aria-label="Bagian pengaturan profil pasien"
        className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={p.activeTab === "MANDIRI"}
          onClick={() => p.setActiveTab("MANDIRI")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            p.activeTab === "MANDIRI"
              ? "bg-blue-50 text-blue-900 border-l-4 border-blue-600"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <IconFileText size={15} />
          <span>Data Diri & Kontak</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={p.activeTab === "KELUARGA"}
          onClick={() => p.setActiveTab("KELUARGA")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            p.activeTab === "KELUARGA"
              ? "bg-blue-50 text-blue-900 border-l-4 border-blue-600"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <IconUsers size={15} />
          <span>Anggota Keluarga ({p.familyMembers.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={p.activeTab === "KYC"}
          onClick={() => p.setActiveTab("KYC")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            p.activeTab === "KYC"
              ? "bg-blue-50 text-blue-900 border-l-4 border-blue-600"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <IconShield size={15} />
          <span>Verifikasi Identitas e-KYC</span>
        </button>
      </div>

      {p.activeTab === "MANDIRI" && (
        <PatientMandiriTab
          phone={p.phone}
          golDarah={p.golDarah}
          alergi={p.alergi}
          emergencyName={p.emergencyName}
          emergencyRelation={p.emergencyRelation}
          emergencyPhone={p.emergencyPhone}
          isSubmitting={p.isSubmittingContact}
          onPhoneChange={p.setPhone}
          onGolDarahChange={p.setGolDarah}
          onAlergiChange={p.setAlergi}
          onEmergencyNameChange={p.setEmergencyName}
          onEmergencyRelationChange={p.setEmergencyRelation}
          onEmergencyPhoneChange={p.setEmergencyPhone}
          onSubmit={p.handleSaveContact}
        />
      )}

      {p.activeTab === "KELUARGA" && (
        <FamilyMemberManager
          members={p.familyMembers}
          todayIso={p.todayIso}
          onMembersChange={p.setFamilyMembers}
          onNotify={(type, text) => p.setToast({ type, text })}
        />
      )}

      {p.activeTab === "KYC" && (
        <PatientKycTab
          isVerified={isVerified}
          todayIso={p.todayIso}
          nik={p.nik}
          namaKtp={p.namaKtp}
          tanggalLahir={p.tanggalLahir}
          alamat={p.alamat}
          ktpFileName={p.ktpFileName}
          selfieFileName={p.selfieFileName}
          watermarkString={p.watermarkString}
          isSubmitting={p.isSubmittingKyc}
          onNikChange={p.setNik}
          onNamaKtpChange={p.setNamaKtp}
          onTanggalLahirChange={p.setTanggalLahir}
          onAlamatChange={p.setAlamat}
          onKtpFileChange={p.setKtpFileName}
          onSelfieFileChange={p.setSelfieFileName}
          onSubmit={p.handleSubmitKyc}
        />
      )}

      <ToastBanner
        message={p.toast?.text || null}
        type={p.toast?.type === "error" ? "error" : "success"}
        onDismiss={() => p.setToast(null)}
      />
    </div>
  );
}
