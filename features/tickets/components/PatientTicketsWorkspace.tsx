"use client";

import React, { useCallback, useEffect, useState } from "react";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import { TroubleTicketSchema } from "@/lib/validations/patient";
import {
  createTroubleTicketServerAction,
  getTroubleTicketsServerAction,
} from "@/lib/actions/ticket";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  getCategoryLabel,
  getStatusMeta,
  type PatientTicketRow,
  type TicketCategory,
} from "./ticket-constants";
import { PatientTicketForm } from "./PatientTicketForm";

export function PatientTicketsWorkspace() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [tickets, setTickets] = useState<PatientTicketRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "RESOLVED">("ALL");
  const [kategori, setKategori] = useState<TicketCategory>("DATA_MISMATCH");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadTicketsFromDb = useCallback(async (user: UserSession) => {
    const ticketRes = await getTroubleTicketsServerAction();
    if (ticketRes.success && Array.isArray(ticketRes.data)) {
      const myTickets: PatientTicketRow[] = (
        ticketRes.data as unknown as Array<{
          id: string;
          reporterId: string | null;
          reporterName: string;
          kategori: string;
          judul: string;
          deskripsi: string;
          status: string;
          createdAt: Date | string;
        }>
      )
        .filter((t) => !t.reporterId || t.reporterId === user.id)
        .map((t) => ({
          id: t.id,
          pengirimId: t.reporterId || user.id,
          pengirimNama: t.reporterName,
          kategori: (t.kategori as TicketCategory) || "OTHER",
          judul: t.judul,
          deskripsi: t.deskripsi,
          status:
            t.status === "RESOLVED"
              ? "RESOLVED"
              : t.status === "INVESTIGATING"
              ? "INVESTIGATING"
              : "OPEN",
          createdAt: new Date(t.createdAt).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));
      setTickets(myTickets);
    } else {
      setTickets([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const s = getUserSession();
        if (!s || !active) return;
        setSession(s);
        await loadTicketsFromDb(s);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadData();
    return () => {
      active = false;
    };
  }, [loadTicketsFromDb]);

  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const investigatingCount = tickets.filter((t) => t.status === "INVESTIGATING").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;

  const visibleTickets = tickets.filter((t) => {
    if (statusFilter === "ACTIVE") return t.status !== "RESOLVED";
    if (statusFilter === "RESOLVED") return t.status === "RESOLVED";
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!session || isSubmitting) return;

    const validation = TroubleTicketSchema.safeParse({ kategori, judul, deskripsi });
    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || "Data tiket tidak valid.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createTroubleTicketServerAction({
        kategori,
        judul,
        deskripsi,
        reporterId: session.id,
        reporterName: session.name,
      });

      if (!res.success) {
        setErrorMsg(res.message || "Gagal mengirimkan tiket kendala ke server.");
        return;
      }

      await loadTicketsFromDb(session);
      setNotif("Laporan kendala berhasil dikirim ke Pusat Insiden Admin Regulator.");
      setJudul("");
      setDeskripsi("");
      setStatusFilter("ALL");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Portal Pasien", href: "/pasien" },
            { label: "Laporan Kendala" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Layanan Pelaporan Kendala Teknis & Ketidaksesuaian Data
        </h1>
        <p className="text-xs text-slate-600 font-medium mt-0.5">
          Sampaikan kendala aplikasi, ketidaksesuaian biodata, atau laporan keberatan akses langsung
          ke Admin Regulator Kemenkes.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block">
            Menunggu Respons
          </span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{openCount}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-blue-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
            Diinvestigasi
          </span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            {investigatingCount}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
            Terselesaikan
          </span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{resolvedCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <PatientTicketForm
          kategori={kategori}
          judul={judul}
          deskripsi={deskripsi}
          isSubmitting={isSubmitting}
          onKategoriChange={setKategori}
          onJudulChange={setJudul}
          onDeskripsiChange={setDeskripsi}
          onSubmit={handleSubmit}
        />

        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 bg-slate-50/80 border-b border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900">Riwayat Tiket Laporan Anda</h2>
              <span className="text-xs font-bold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                {tickets.length} Laporan
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  statusFilter === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                Semua ({tickets.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  statusFilter === "ACTIVE"
                    ? "bg-amber-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                Aktif ({openCount + investigatingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("RESOLVED")}
                className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  statusFilter === "RESOLVED"
                    ? "bg-emerald-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                Selesai ({resolvedCount})
              </button>
            </div>
          </div>

          <div className="max-h-[580px] overflow-y-auto p-4 space-y-3">
            {isLoading ? (
              <p className="text-xs text-slate-500 text-center py-10 font-medium">
                Memuat tiket laporan Anda...
              </p>
            ) : visibleTickets.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-1">
                <p className="text-xs font-bold text-slate-700">
                  Belum ada tiket laporan pada filter ini.
                </p>
                <p className="text-xs text-slate-500">
                  Gunakan formulir di sebelah kiri apabila Anda menemui kendala teknis atau data.
                </p>
              </div>
            ) : (
              visibleTickets.map((t) => {
                const statusMeta = getStatusMeta(t.status);
                return (
                  <article
                    key={t.id}
                    className={`p-4 rounded-2xl bg-slate-50/70 border border-slate-200 border-l-4 ${statusMeta.borderClass} space-y-2`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-slate-600">{t.id}</span>
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-slate-900">{t.judul}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{t.deskripsi}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px] text-slate-500 font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                        {getCategoryLabel(t.kategori)}
                      </span>
                      <span>{t.createdAt}</span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      <ToastBanner
        message={errorMsg || notif}
        type={errorMsg ? "error" : "success"}
        onDismiss={() => {
          setErrorMsg(null);
          setNotif(null);
        }}
      />
    </div>
  );
}
