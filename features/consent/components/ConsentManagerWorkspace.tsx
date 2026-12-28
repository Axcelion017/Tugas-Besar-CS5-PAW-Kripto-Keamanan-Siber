"use client";

import React from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ConfirmModal } from "@/components/ui/Modal";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { IconBuilding, IconCheck, IconShield } from "@/components/ui/Icons";
import { useConsentManager } from "./useConsentManager";
import { GrantAccessFormCard } from "./GrantAccessFormCard";
import { GrantListPanel } from "./GrantListPanel";

export function ConsentManagerWorkspace() {
  const c = useConsentManager();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Portal Pasien", href: "/pasien" },
              { label: "Izin Akses Medis" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Manajemen Hak Akses Medis (Consent Control)
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-2xl">
            Atur dokter atau fasilitas kesehatan yang diizinkan membaca rekam medis terenkripsi Anda
            sesuai <strong>UU PDP No. 27/2022</strong>. Pencabutan berlaku seketika.
          </p>
        </div>

        <Link
          href="/pasien/audit-log"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 rounded-xl border border-slate-200 text-xs font-bold shadow-xs transition self-start"
        >
          <IconShield size={15} className="text-slate-600" />
          <span>Lihat Jejak Akses Medis →</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Izin Aktif</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{c.activeCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Entitas berizin membaca RME</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <IconCheck size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Dicabut (Revoked)
            </p>
            <p className="text-2xl font-black text-red-700 mt-1">{c.revokedCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Akses diputus lewat 1-Click Revoke</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center">
            <IconShield size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Riwayat
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">{c.grants.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Tercatat permanen di PostgreSQL</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
            <IconBuilding size={18} />
          </div>
        </div>
      </div>

      <GrantAccessFormCard
        targetType={c.targetType}
        selectedEntityId={c.selectedEntityId}
        validDays={c.validDays}
        doctors={c.doctors}
        faskesList={c.faskesList}
        isLoading={c.isLoading}
        isSubmitting={c.isSubmitting}
        onSwitchTargetType={c.handleSwitchTargetType}
        onSelectEntity={c.setSelectedEntityId}
        onSelectDays={c.setValidDays}
        onSubmit={c.handleGrantNew}
      />

      <GrantListPanel
        totalGrants={c.grants.length}
        filteredGrants={c.filteredGrants}
        isLoading={c.isLoading}
        isSubmitting={c.isSubmitting}
        searchQuery={c.searchQuery}
        statusFilter={c.statusFilter}
        onSearchChange={c.setSearchQuery}
        onStatusFilterChange={c.setStatusFilter}
        onExtend={(id, nama) => void c.handleExtendGrant(id, nama)}
        onRevoke={(id, nama) => void c.handleRevoke(id, nama)}
        onRequestDelete={c.setPendingDeleteGrantId}
      />

      <ConfirmModal
        isOpen={Boolean(c.pendingDeleteGrantId)}
        onClose={() => c.setPendingDeleteGrantId(null)}
        onConfirm={() => void c.confirmDeleteGrant()}
        title="Hapus Riwayat Izin Akses?"
        description={`Riwayat izin akses ${c.pendingDeleteGrantId || ""} akan dihapus permanen dari PostgreSQL. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Permanen"
        tone="danger"
        isBusy={c.isSubmitting}
      />

      <ToastBanner
        message={c.notif?.msg || null}
        type={c.notif?.type === "err" ? "error" : "success"}
        onDismiss={() => c.setNotif(null)}
      />
    </div>
  );
}
