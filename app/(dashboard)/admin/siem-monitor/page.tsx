"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ToastBanner } from "@/components/ui/ToastBanner";
import {
  IconActivity,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconRefreshCw,
  IconSearch,
  IconShield,
} from "@/components/ui/Icons";
import { SecurityAuditLog } from "@/lib/db/mockData";
import {
  getSiemAuditLogsServerAction,
  simulateSiemSecurityEventServerAction,
} from "@/lib/actions/admin";

const PAGE_SIZE = 10;

const ACTION_OPTIONS = [
  { value: "ALL", label: "Semua Jenis Event" },
  { value: "IDOR_BLOCKED", label: "IDOR_BLOCKED (Blokir BOLA)" },
  { value: "HMAC_MISMATCH", label: "HMAC_MISMATCH (Integritas Gagal)" },
  { value: "BREAK_GLASS_ACCESS", label: "BREAK_GLASS_ACCESS (Darurat IGD)" },
  { value: "QUARANTINE_FASKES", label: "QUARANTINE_FASKES (Kill-Switch)" },
  { value: "REVOKE_CONSENT", label: "REVOKE_CONSENT (Cabut Izin)" },
  { value: "WRITE_RME", label: "WRITE_RME (Penulisan RME)" },
  { value: "VIEW_RME", label: "VIEW_RME (Akses Baca RME)" },
  { value: "ASSIGN_DPJP", label: "ASSIGN_DPJP (Penugasan Dokter)" },
  { value: "CHECK_IN_TRIAGE", label: "CHECK_IN_TRIAGE (Admisi/Triase)" },
  { value: "LOGIN", label: "LOGIN (Autentikasi)" },
  { value: "HMAC_VERIFIED", label: "HMAC_VERIFIED (Integritas Sah)" },
] as const;

const ROLE_OPTIONS = [
  { value: "ALL", label: "Semua Peran" },
  { value: "pasien", label: "Pasien" },
  { value: "nakes", label: "Dokter (Nakes)" },
  { value: "staf", label: "Staf Triase" },
  { value: "admin", label: "Admin" },
] as const;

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

export default function SiemMonitorPage() {
  const [logs, setLogs] = useState<SecurityAuditLog[]>([]);
  const [severityFilter, setSeverityFilter] = useState<"ALL" | "INFO" | "WARN" | "CRITICAL">("ALL");
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "pasien" | "nakes" | "staf" | "admin">("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [fromDateTime, setFromDateTime] = useState("");
  const [toDateTime, setToDateTime] = useState("");
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    totalFiltered: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({
    totalAll: 0,
    critical: 0,
    warn: 0,
    info: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Debounce pencarian 300ms agar query PostgreSQL tetap ringan
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadLogsFromDb = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getSiemAuditLogsServerAction({
        page,
        pageSize: PAGE_SIZE,
        severity: severityFilter,
        action: actionFilter,
        role: roleFilter,
        search: debouncedSearch,
        fromDateTime: localInputToIso(fromDateTime),
        toDateTime: localInputToIso(toDateTime),
      });
      if (res.success && Array.isArray(res.data)) {
        setLogs(res.data as unknown as SecurityAuditLog[]);
        if (res.pagination) {
          setPagination(res.pagination);
          setPageInput(String(res.pagination.page));
        }
        if (res.summary) setSummary(res.summary);
      }
    } catch (err) {
      console.warn("Gagal memuat SIEM logs dari PostgreSQL:", err);
      setToast({ type: "error", msg: "Gagal memuat log SIEM dari server." });
    } finally {
      setIsLoading(false);
    }
  }, [page, severityFilter, actionFilter, roleFilter, debouncedSearch, fromDateTime, toDateTime]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLogsFromDb();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLogsFromDb]);

  const handleSimulateAttack = async (type: "IDOR" | "HMAC" | "BREAK_GLASS") => {
    setIsSimulating(true);
    try {
      const res = await simulateSiemSecurityEventServerAction(type);
      if (res.success) {
        setToast({ type: "success", msg: res.message || "Event simulasi SIEM berhasil dicatat." });
        if (page !== 1) {
          setPage(1);
        } else {
          await loadLogsFromDb();
        }
      } else {
        setToast({ type: "error", msg: res.message || "Gagal mencatat simulasi SIEM." });
      }
    } finally {
      setIsSimulating(false);
    }
  };

  const hasActiveFilters =
    severityFilter !== "ALL" ||
    actionFilter !== "ALL" ||
    roleFilter !== "ALL" ||
    searchInput.trim().length > 0 ||
    fromDateTime.length > 0 ||
    toDateTime.length > 0;

  const handleResetFilters = () => {
    setSeverityFilter("ALL");
    setActionFilter("ALL");
    setRoleFilter("ALL");
    setSearchInput("");
    setDebouncedSearch("");
    setFromDateTime("");
    setToDateTime("");
    setPage(1);
    setPageInput("1");
  };

  const applyTimePreset = (preset: "1H" | "TODAY" | "7D" | "CLEAR") => {
    if (preset === "CLEAR") {
      setFromDateTime("");
      setToDateTime("");
      setPage(1);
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
    setPage(1);
  };

  const commitPageJump = () => {
    const parsed = Number.parseInt(pageInput.trim(), 10);
    if (Number.isNaN(parsed)) {
      setPageInput(String(pagination.page));
      return;
    }
    const clamped = Math.min(Math.max(1, parsed), pagination.totalPages);
    setPageInput(String(clamped));
    if (clamped !== page) {
      setPage(clamped);
    }
  };

  const startIdx =
    pagination.totalFiltered === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endIdx = Math.min(pagination.page * pagination.pageSize, pagination.totalFiltered);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Konsol Admin", href: "/admin" },
              { label: "SIEM Security Monitor" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            SIEM Live Security Feed &amp; Deteksi Serangan Siber
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-2xl">
            Pemantauan pelanggaran BOLA/IDOR, kegagalan integritas HMAC, dan akses darurat Break-Glass dengan pemuatan ringan <strong>maksimal 10 event per halaman</strong> langsung dari PostgreSQL.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadLogsFromDb()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 rounded-xl border border-slate-200 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50 self-start"
        >
          <IconRefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
          <span>{isLoading ? "Memuat..." : "Muat Ulang"}</span>
        </button>
      </div>

      {/* Ringkasan 4 KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Event</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{summary.totalAll}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
            <IconActivity size={17} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-red-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">Kritis (CRITICAL)</p>
            <p className="text-2xl font-black text-red-700 mt-1">{summary.critical}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center">
            <IconAlertTriangle size={17} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Peringatan (WARN)</p>
            <p className="text-2xl font-black text-amber-700 mt-1">{summary.warn}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <IconShield size={17} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Normal (INFO)</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{summary.info}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <IconCheck size={17} />
          </div>
        </div>
      </div>

      {/* Kontrol Pencarian, Filter & Simulasi */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        {/* Baris 1: Search + Filter Action + Filter Role */}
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
              placeholder="Cari aktor, resource (/api/...), IP, atau detail kejadian..."
              aria-label="Cari log keamanan SIEM"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="siem-action-filter" className="sr-only">
              Filter Jenis Event
            </label>
            <select
              id="siem-action-filter"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            >
              {ACTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="siem-role-filter" className="sr-only">
              Filter Peran Aktor
            </label>
            <select
              id="siem-role-filter"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as typeof roleFilter);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Baris 2: Filter Rentang Tanggal & Waktu */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="siem-from-datetime"
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
            >
              <IconCalendar size={12} />
              <span>Dari Tanggal &amp; Waktu</span>
            </label>
            <input
              id="siem-from-datetime"
              type="datetime-local"
              value={fromDateTime}
              onChange={(e) => {
                setFromDateTime(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-slate-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="siem-to-datetime"
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1"
            >
              <IconCalendar size={12} />
              <span>Sampai Tanggal &amp; Waktu</span>
            </label>
            <input
              id="siem-to-datetime"
              type="datetime-local"
              value={toDateTime}
              min={fromDateTime || undefined}
              onChange={(e) => {
                setToDateTime(e.target.value);
                setPage(1);
              }}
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
            {(fromDateTime || toDateTime) && (
              <button
                type="button"
                onClick={() => applyTimePreset("CLEAR")}
                className="px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition cursor-pointer"
              >
                Hapus Waktu
              </button>
            )}
          </div>
        </div>

        {/* Baris 3: Filter Severity + Simulasi Uji SIEM */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">
              Tingkat Bahaya:
            </span>
            {(["ALL", "CRITICAL", "WARN", "INFO"] as const).map((sev) => (
              <button
                type="button"
                key={sev}
                onClick={() => {
                  setSeverityFilter(sev);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  severityFilter === sev
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                }`}
              >
                {sev === "ALL" ? "Semua" : sev}
              </button>
            ))}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-1.5 text-xs font-bold text-red-600 hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase mr-0.5">
              Simulasi Uji:
            </span>
            <button
              type="button"
              disabled={isSimulating}
              onClick={() => void handleSimulateAttack("IDOR")}
              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-800 rounded-xl text-xs font-bold transition cursor-pointer border border-red-200"
            >
              BOLA / IDOR
            </button>
            <button
              type="button"
              disabled={isSimulating}
              onClick={() => void handleSimulateAttack("HMAC")}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 rounded-xl text-xs font-bold transition cursor-pointer border border-amber-200"
            >
              HMAC Mismatch
            </button>
            <button
              type="button"
              disabled={isSimulating}
              onClick={() => void handleSimulateAttack("BREAK_GLASS")}
              className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 disabled:opacity-50 text-purple-900 rounded-xl text-xs font-bold transition cursor-pointer border border-purple-200"
            >
              Break-Glass IGD
            </button>
          </div>
        </div>
      </div>

      {/* Tabel SIEM (Maksimal 10 baris per halaman) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Security Event Audit Stream
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan <strong className="text-slate-800">{startIdx}–{endIdx}</strong> dari{" "}
              <strong className="text-slate-800">{pagination.totalFiltered}</strong> event cocok (maks. {PAGE_SIZE} baris/halaman).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Gateway Sensor Online
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">Waktu</th>
                <th className="p-4">Action Event</th>
                <th className="p-4">Aktor Pengakses</th>
                <th className="p-4">Resource Target</th>
                <th className="p-4">IP &amp; User Agent</th>
                <th className="p-4">Tingkat</th>
                <th className="p-4">Detail Kejadian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center font-sans text-xs text-slate-500">
                    Memuat maksimal 10 log keamanan terbaru dari PostgreSQL...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center font-sans space-y-1">
                    <p className="text-sm font-bold text-slate-700">
                      Tidak ada log keamanan yang cocok
                    </p>
                    <p className="text-xs text-slate-500">
                      Coba ubah kata kunci pencarian atau reset filter tingkat bahaya / jenis event.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((item) => {
                  const isCrit = item.severity === "CRITICAL";
                  const isWarn = item.severity === "WARN";

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/70 transition ${
                        isCrit ? "bg-red-50/40 text-red-950" : ""
                      }`}
                    >
                      <td className="p-4 text-slate-600 whitespace-nowrap text-[11px]">
                        {item.timestamp}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            isCrit
                              ? "bg-red-100 text-red-900 border border-red-200"
                              : isWarn
                              ? "bg-amber-100 text-amber-900 border border-amber-200"
                              : "bg-slate-100 text-slate-800 border border-slate-200"
                          }`}
                        >
                          {item.action}
                        </span>
                      </td>
                      <td className="p-4 font-sans font-bold text-slate-900 whitespace-nowrap">
                        {item.actorName}{" "}
                        <span className="text-[11px] font-semibold text-slate-500">
                          ({item.actorRole})
                        </span>
                      </td>
                      <td className="p-4 text-slate-700 text-[11px] max-w-[200px] truncate" title={item.targetResource}>
                        {item.targetResource}
                      </td>
                      <td className="p-4 text-slate-500 text-[11px] max-w-[200px] truncate" title={`${item.ipAddress} • ${item.userAgent}`}>
                        {item.ipAddress} • {item.userAgent}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${
                            isCrit
                              ? "bg-red-600 text-white"
                              : isWarn
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {item.severity}
                        </span>
                      </td>
                      <td className="p-4 font-sans text-xs text-slate-800 max-w-md leading-relaxed">
                        {item.detail}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Paginasi */}
        <div className="px-5 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitPageJump();
            }}
            className="flex items-center gap-2 text-xs font-semibold text-slate-600"
          >
            <label htmlFor="siem-page-jump">Halaman</label>
            <input
              id="siem-page-jump"
              type="text"
              inputMode="numeric"
              value={pageInput}
              disabled={isLoading || pagination.totalPages <= 1}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              onBlur={commitPageJump}
              aria-label={`Masukkan nomor halaman antara 1 sampai ${pagination.totalPages}`}
              className="w-14 px-2 py-1.5 text-center rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-slate-400 focus:outline-none disabled:opacity-50"
            />
            <span>
              dari <strong className="text-slate-900">{pagination.totalPages}</strong>
            </span>
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isLoading || pagination.page <= 1}
              onClick={() => {
                const prev = Math.max(1, pagination.page - 1);
                setPage(prev);
                setPageInput(String(prev));
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
            >
              ← Sebelumnya
            </button>
            <button
              type="button"
              disabled={isLoading || pagination.page >= pagination.totalPages}
              onClick={() => {
                const next = Math.min(pagination.totalPages, pagination.page + 1);
                setPage(next);
                setPageInput(String(next));
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      </div>

      <ToastBanner
        message={toast?.msg || null}
        type={toast?.type || "success"}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
