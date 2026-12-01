"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import { getPatientAuditLogsServerAction } from "@/lib/actions/audit";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconEye,
  IconMessageSquare,
  IconRefreshCw,
  IconSearch,
  IconShield,
} from "@/components/ui/Icons";

interface PatientNotification {
  id: string;
  senderName: string;
  senderRole: string;
  senderFaskes: string;
  action: string;
  actionTitle: string;
  message: string;
  targetDoc: string;
  timestamp: string;
  severity: "INFO" | "WARN";
}

const BATCH_SIZE = 5;

const ACTION_OPTIONS = [
  { value: "ALL", label: "Semua Aktivitas" },
  { value: "VIEW_RME", label: "Pembukaan Rekam Medis" },
  { value: "WRITE_RME", label: "Penulisan Rekam Medis" },
  { value: "REVOKE_CONSENT", label: "Pencabutan Izin (Revoke)" },
  { value: "BREAK_GLASS_ACCESS", label: "Akses Darurat IGD" },
  { value: "IDOR_BLOCKED", label: "Blokir Akses Tidak Sah" },
  { value: "HMAC_MISMATCH", label: "Peringatan Integritas" },
  { value: "ASSIGN_DPJP", label: "Penugasan Dokter DPJP" },
  { value: "CHECK_IN_TRIAGE", label: "Check-In & Triase" },
  { value: "LOGIN", label: "Masuk Akun" },
] as const;

function mapAuditActionTitle(action: string): string {
  switch (action) {
    case "VIEW_RME":
      return "Dokter Membuka & Memeriksa Rekam Medis Anda";
    case "WRITE_RME":
      return "Rekam Medis Klinis Baru Ditandatangani Dokter";
    case "REVOKE_CONSENT":
      return "Pencabutan Izin Akses Medis (1-Click Revoke)";
    case "BREAK_GLASS_ACCESS":
      return "Akses Darurat IGD (Break-Glass Protocol)";
    case "IDOR_BLOCKED":
      return "Percobaan Akses Tidak Sah Berhasil Diblokir (BOLA Guard)";
    case "HMAC_MISMATCH":
      return "Peringatan Integritas Kriptografi (HMAC Mismatch)";
    case "HMAC_VERIFIED":
      return "Integritas Berkas Rekam Medis Terverifikasi";
    case "CHECK_IN_TRIAGE":
      return "Check-In Loket & Pengkajian Triase Tanda Vital";
    case "ASSIGN_DPJP":
      return "Penunjukan Dokter DPJP Terverifikasi PIN";
    case "QUARANTINE_FASKES":
      return "Status Keamanan Faskes Diperbarui Regulator";
    case "LOGIN":
      return "Sesi Masuk Akun Anda Berhasil";
    default:
      return "Aktivitas Akses Berkas Medis";
  }
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function mapRawAuditLogs(
  rawList: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    detail: string;
    targetResource: string;
    timestamp: Date | string;
    severity: string;
  }>
): PatientNotification[] {
  return rawList.map((log) => ({
    id: log.id,
    senderName: log.actorName,
    senderRole: log.actorRole.toUpperCase(),
    senderFaskes: "JagaMedis Audit Trail",
    action: log.action,
    actionTitle: mapAuditActionTitle(log.action),
    message: log.detail,
    targetDoc: log.targetResource,
    timestamp: new Date(log.timestamp).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    severity: log.severity === "CRITICAL" || log.severity === "WARN" ? "WARN" : "INFO",
  }));
}

export default function PasienAuditLogPage() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [selectedNotif, setSelectedNotif] = useState<PatientNotification | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [filterSeverity, setFilterSeverity] = useState<"ALL" | "INFO" | "WARN">("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [fromDateTime, setFromDateTime] = useState("");
  const [toDateTime, setToDateTime] = useState("");
  const [loadedPage, setLoadedPage] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  const [summary, setSummary] = useState({
    totalAll: 0,
    info: 0,
    warn: 0,
  });

  const detailPaneRef = useRef<HTMLDivElement>(null);

  // Debounce pencarian 300ms agar ringan di PostgreSQL
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadInitialBatch = useCallback(async () => {
    const s = getUserSession();
    if (!s) {
      setIsLoading(false);
      return;
    }
    setSession(s);
    setIsLoading(true);

    try {
      const dbRes = await getPatientAuditLogsServerAction({
        patientId: s.id,
        page: 1,
        pageSize: BATCH_SIZE,
        severity: filterSeverity,
        action: actionFilter,
        search: debouncedSearch,
        fromDateTime: localInputToIso(fromDateTime),
        toDateTime: localInputToIso(toDateTime),
      });

      if (dbRes.success && Array.isArray(dbRes.data)) {
        const mapped = mapRawAuditLogs(dbRes.data as Parameters<typeof mapRawAuditLogs>[0]);
        setNotifications(mapped);
        setSelectedNotif((prev) =>
          prev && mapped.some((m) => m.id === prev.id) ? prev : mapped[0] || null
        );
        setLoadedPage(1);
        setTotalFiltered(dbRes.pagination?.totalFiltered ?? mapped.length);
        if (dbRes.summary) {
          setSummary(dbRes.summary);
        }
      } else {
        setNotifications([]);
        setSelectedNotif(null);
        setTotalFiltered(0);
      }
    } catch {
      setNotifications([]);
      setSelectedNotif(null);
      setTotalFiltered(0);
    } finally {
      setIsLoading(false);
    }
  }, [filterSeverity, actionFilter, debouncedSearch, fromDateTime, toDateTime]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInitialBatch();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadInitialBatch]);

  const handleLoadMore = async () => {
    if (!session || isLoadingMore || notifications.length >= totalFiltered) return;
    const nextPage = loadedPage + 1;
    setIsLoadingMore(true);
    try {
      const dbRes = await getPatientAuditLogsServerAction({
        patientId: session.id,
        page: nextPage,
        pageSize: BATCH_SIZE,
        severity: filterSeverity,
        action: actionFilter,
        search: debouncedSearch,
        fromDateTime: localInputToIso(fromDateTime),
        toDateTime: localInputToIso(toDateTime),
      });

      if (dbRes.success && Array.isArray(dbRes.data)) {
        const mapped = mapRawAuditLogs(dbRes.data as Parameters<typeof mapRawAuditLogs>[0]);
        setNotifications((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const uniqueNext = mapped.filter((item) => !seen.has(item.id));
          return [...prev, ...uniqueNext];
        });
        setLoadedPage(nextPage);
        if (dbRes.pagination) {
          setTotalFiltered(dbRes.pagination.totalFiltered);
        }
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const hasActiveFilters =
    filterSeverity !== "ALL" ||
    actionFilter !== "ALL" ||
    searchInput.trim().length > 0 ||
    fromDateTime.length > 0 ||
    toDateTime.length > 0;

  const handleResetFilters = () => {
    setFilterSeverity("ALL");
    setActionFilter("ALL");
    setSearchInput("");
    setDebouncedSearch("");
    setFromDateTime("");
    setToDateTime("");
  };

  const applyTimePreset = (preset: "1H" | "TODAY" | "7D" | "CLEAR") => {
    if (preset === "CLEAR") {
      setFromDateTime("");
      setToDateTime("");
      return;
    }

    const now = new Date();
    let start: Date;
    if (preset === "1H") {
      start = new Date(now.getTime() - 60 * 60 * 1000);
    } else if (preset === "TODAY") {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    } else {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    setFromDateTime(toLocalDateTimeInputValue(start));
    setToDateTime(toLocalDateTimeInputValue(now));
  };

  const handleSelectItem = (item: PatientNotification) => {
    setSelectedNotif(item);
    if (typeof window !== "undefined" && window.innerWidth < 1024 && detailPaneRef.current) {
      detailPaneRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const remainingCount = Math.max(0, totalFiltered - notifications.length);

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Portal Pasien", href: "/pasien" },
              { label: "Notifikasi Akses Medis" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Notifikasi Akses Rekam Medis
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-2xl">
            Setiap kali dokter, perawat, atau faskes mengakses riwayat kesehatan Anda, pemberitahuan transparansi dicatat otomatis sesuai{" "}
            <strong>UU PDP No. 27/2022</strong> (muatan ringan <strong>{BATCH_SIZE} pesan per batch</strong>).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadInitialBatch()}
          disabled={isLoading || !session}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 rounded-xl border border-slate-200 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50 self-start"
        >
          <IconRefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
          <span>{isLoading ? "Memuat..." : "Muat Ulang"}</span>
        </button>
      </div>

      {/* Ringkasan 3 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Pesan</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{summary.totalAll}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
            <IconMessageSquare size={17} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Aktivitas Sah</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{summary.info}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <IconCheck size={17} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Peringatan</p>
            <p className="text-2xl font-black text-amber-700 mt-1">{summary.warn}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <IconAlertTriangle size={17} />
          </div>
        </div>
      </div>

      {/* Kontrol Pencarian & Filter */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        {/* Baris 1: Search + Jenis Aktivitas + Filter Severity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <IconSearch
              size={15}
              className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama dokter, berkas, atau uraian kejadian..."
              aria-label="Cari notifikasi akses medis"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="pasien-audit-action" className="sr-only">
              Filter Jenis Aktivitas
            </label>
            <select
              id="pasien-audit-action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            >
              {ACTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 flex items-center gap-1.5 flex-wrap lg:justify-end">
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "INFO", label: "Aktivitas Sah" },
                { id: "WARN", label: "Peringatan" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterSeverity(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  filterSeverity === tab.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Baris 2: Filter Rentang Tanggal & Waktu */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="pasien-audit-from"
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
            >
              <IconCalendar size={12} />
              <span>Dari Tanggal &amp; Waktu</span>
            </label>
            <input
              id="pasien-audit-from"
              type="datetime-local"
              value={fromDateTime}
              onChange={(e) => setFromDateTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="pasien-audit-to"
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
            >
              <IconCalendar size={12} />
              <span>Sampai Tanggal &amp; Waktu</span>
            </label>
            <input
              id="pasien-audit-to"
              type="datetime-local"
              value={toDateTime}
              min={fromDateTime || undefined}
              onChange={(e) => setToDateTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5 lg:justify-end">
            <button
              type="button"
              onClick={() => applyTimePreset("1H")}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              1 Jam
            </button>
            <button
              type="button"
              onClick={() => applyTimePreset("TODAY")}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => applyTimePreset("7D")}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              7 Hari
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid Kotak Masuk Scroll Ringan (Kiri) + Detail Pesan (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Daftar Pesan Masuk dengan Scroll & Batas 5/batch */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-black uppercase text-slate-700 tracking-wider block">
                Kotak Masuk Aktivitas
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Menampilkan {notifications.length} dari {totalFiltered} pesan
              </span>
            </div>
            <span className="text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-full border border-slate-200 shrink-0">
              {BATCH_SIZE} / muatan
            </span>
          </div>

          <div className="max-h-[440px] sm:max-h-[540px] overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="p-10 text-center text-slate-500 text-xs font-medium">
                Memuat 5 pesan terbaru dari PostgreSQL...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center space-y-1">
                <p className="text-sm font-bold text-slate-700">Tidak ada notifikasi</p>
                <p className="text-xs text-slate-500">
                  Coba ubah filter jenis aktivitas, rentang waktu, atau kata kunci pencarian.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isSelected = selectedNotif?.id === item.id;
                const isWarning = item.severity === "WARN";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className={`w-full p-4 transition cursor-pointer text-left space-y-1.5 border-l-4 ${
                      isSelected
                        ? "bg-red-50/60 border-red-600"
                        : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isWarning ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                        />
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {item.senderName}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono shrink-0">
                        {item.timestamp}
                      </span>
                    </div>

                    <h4
                      className={`text-xs font-black line-clamp-1 ${
                        isSelected ? "text-red-900" : "text-slate-800"
                      }`}
                    >
                      {item.actionTitle}
                    </h4>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {item.senderRole}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 truncate">
                        • {item.targetDoc}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {remainingCount > 0 && (
            <div className="p-3 bg-slate-50/80 border-t border-slate-100">
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => void handleLoadMore()}
                className="w-full py-2 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer"
              >
                {isLoadingMore
                  ? "Memuat 5 pesan berikutnya..."
                  : `Muat ${Math.min(BATCH_SIZE, remainingCount)} Pesan Berikutnya (${remainingCount} tersisa)`}
              </button>
            </div>
          )}
        </div>

        {/* Kolom Kanan: Detail Isi Pesan */}
        <div
          ref={detailPaneRef}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
        >
          {selectedNotif ? (
            <div className="space-y-6">
              {/* Header Surat */}
              <div className="border-b border-slate-100 pb-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                      selectedNotif.severity === "WARN"
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-emerald-100 text-emerald-900 border-emerald-300"
                    }`}
                  >
                    {selectedNotif.severity === "WARN"
                      ? "Peringatan Keamanan Sistem"
                      : "Aktivitas Terverifikasi Sah"}
                  </span>
                  <span className="text-xs text-slate-500 font-mono font-medium">
                    {selectedNotif.timestamp}
                  </span>
                </div>

                <h2 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
                  {selectedNotif.actionTitle}
                </h2>

                {/* Metadata Pengirim */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 uppercase font-bold block text-[11px]">
                      Pelaku Akses (Aktor)
                    </span>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">
                      {selectedNotif.senderName}
                    </p>
                    <p className="text-slate-600 font-medium">
                      Peran: <strong className="text-slate-800">{selectedNotif.senderRole}</strong>
                    </p>
                  </div>

                  <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                    <span className="text-slate-500 uppercase font-bold block text-[11px]">
                      Target Berkas
                    </span>
                    <span className="font-mono text-slate-800 font-bold block text-xs mt-0.5 break-all">
                      {selectedNotif.targetDoc}
                    </span>
                    <span className="text-emerald-700 font-bold inline-flex items-center gap-1 mt-1">
                      <IconCheck className="w-3.5 h-3.5" />
                      Tercatat di Jejak Audit Kemenkes
                    </span>
                  </div>
                </div>
              </div>

              {/* Isi Pesan Lengkap */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Uraian Kejadian
                </h3>
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm leading-relaxed space-y-3">
                  <p>{selectedNotif.message}</p>
                  <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                    Berdasarkan <strong>UU Pelindungan Data Pribadi (UU PDP No. 27/2022)</strong>, Anda berhak mengetahui setiap pihak yang memproses rekam medis Anda serta mencabut izin akses kapan saja.
                  </p>
                </div>
              </div>

              {/* Rekomendasi Aksi Pasien */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                    <IconShield className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Ingin membatasi atau mencabut akses ini?
                    </h4>
                    <p className="text-xs text-slate-600">
                      Hentikan hak akses dokter atau faskes secara instan lewat 1-Click Revoke.
                    </p>
                  </div>
                </div>

                <Link
                  href="/pasien/consent"
                  className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white text-xs font-black uppercase tracking-wider rounded-xl transition text-center whitespace-nowrap shadow-xs"
                >
                  Kelola Izin Akses →
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-500 space-y-2">
              <IconEye className="w-8 h-8 mx-auto opacity-50" />
              <p className="text-sm font-semibold">
                Pilih salah satu pesan di kotak masuk untuk melihat rincian aktivitas.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
