"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ToastBanner } from "@/components/ui/ToastBanner";
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconRefreshCw,
  IconShield,
} from "@/components/ui/Icons";
import type { SecurityAuditLog } from "@/lib/types";
import {
  getSiemAuditLogsServerAction,
  simulateSiemSecurityEventServerAction,
} from "@/lib/actions/admin";
import {
  localInputToIso,
  PAGE_SIZE,
  toLocalDateTimeInputValue,
} from "./siem-utils";
import {
  SiemFilterControls,
  type SiemRoleFilter,
  type SiemSeverityFilter,
} from "./SiemFilterControls";
import { SiemEventsTable } from "./SiemEventsTable";

export function SiemMonitorWorkspace() {
  const [logs, setLogs] = useState<SecurityAuditLog[]>([]);
  const [severityFilter, setSeverityFilter] = useState<SiemSeverityFilter>("ALL");
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<SiemRoleFilter>("ALL");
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
  const [summary, setSummary] = useState({ totalAll: 0, critical: 0, warn: 0, info: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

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
    const start =
      preset === "1H"
        ? new Date(now.getTime() - 60 * 60 * 1000)
        : preset === "TODAY"
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
        : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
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
    if (clamped !== page) setPage(clamped);
  };

  return (
    <div className="space-y-6">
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

      <SiemFilterControls
        searchInput={searchInput}
        actionFilter={actionFilter}
        roleFilter={roleFilter}
        severityFilter={severityFilter}
        fromDateTime={fromDateTime}
        toDateTime={toDateTime}
        hasActiveFilters={hasActiveFilters}
        isSimulating={isSimulating}
        onSearchChange={setSearchInput}
        onActionChange={(val) => {
          setActionFilter(val);
          setPage(1);
        }}
        onRoleChange={(val) => {
          setRoleFilter(val);
          setPage(1);
        }}
        onSeverityChange={(val) => {
          setSeverityFilter(val);
          setPage(1);
        }}
        onFromChange={(val) => {
          setFromDateTime(val);
          setPage(1);
        }}
        onToChange={(val) => {
          setToDateTime(val);
          setPage(1);
        }}
        onApplyPreset={applyTimePreset}
        onResetFilters={handleResetFilters}
        onSimulateAttack={(t) => void handleSimulateAttack(t)}
      />

      <SiemEventsTable
        logs={logs}
        isLoading={isLoading}
        pagination={pagination}
        pageInput={pageInput}
        onPageInputChange={setPageInput}
        onCommitPageJump={commitPageJump}
        onPrevPage={() => {
          const prev = Math.max(1, pagination.page - 1);
          setPage(prev);
          setPageInput(String(prev));
        }}
        onNextPage={() => {
          const next = Math.min(pagination.totalPages, pagination.page + 1);
          setPage(next);
          setPageInput(String(next));
        }}
      />

      <ToastBanner
        message={toast?.msg || null}
        type={toast?.type || "success"}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
