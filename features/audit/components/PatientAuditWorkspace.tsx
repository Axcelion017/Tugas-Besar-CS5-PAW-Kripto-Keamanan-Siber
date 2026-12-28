"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import { getPatientAuditLogsServerAction } from "@/lib/actions/audit";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  IconAlertTriangle,
  IconCheck,
  IconMessageSquare,
  IconRefreshCw,
} from "@/components/ui/Icons";
import {
  BATCH_SIZE,
  localInputToIso,
  mapRawAuditLogs,
  toLocalDateTimeInputValue,
  type PatientNotification,
} from "./audit-utils";
import { AuditFilterBar } from "./AuditFilterBar";
import { AuditInboxList } from "./AuditInboxList";
import { AuditNotificationDetail } from "./AuditNotificationDetail";

export function PatientAuditWorkspace() {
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
  const [summary, setSummary] = useState({ totalAll: 0, info: 0, warn: 0 });

  const detailPaneRef = useRef<HTMLDivElement>(null);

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
        if (dbRes.summary) setSummary(dbRes.summary);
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
          return [...prev, ...mapped.filter((item) => !seen.has(item.id))];
        });
        setLoadedPage(nextPage);
        if (dbRes.pagination) setTotalFiltered(dbRes.pagination.totalFiltered);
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
    const start =
      preset === "1H"
        ? new Date(now.getTime() - 60 * 60 * 1000)
        : preset === "TODAY"
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
        : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    setFromDateTime(toLocalDateTimeInputValue(start));
    setToDateTime(toLocalDateTimeInputValue(now));
  };

  const handleSelectItem = (item: PatientNotification) => {
    setSelectedNotif(item);
    if (typeof window !== "undefined" && window.innerWidth < 1024 && detailPaneRef.current) {
      detailPaneRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="space-y-6">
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

      <AuditFilterBar
        searchInput={searchInput}
        actionFilter={actionFilter}
        filterSeverity={filterSeverity}
        fromDateTime={fromDateTime}
        toDateTime={toDateTime}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={setSearchInput}
        onActionChange={setActionFilter}
        onSeverityChange={setFilterSeverity}
        onFromChange={setFromDateTime}
        onToChange={setToDateTime}
        onApplyPreset={applyTimePreset}
        onReset={handleResetFilters}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <AuditInboxList
          notifications={notifications}
          selectedNotifId={selectedNotif?.id ?? null}
          totalFiltered={totalFiltered}
          isLoading={isLoading}
          isLoadingMore={isLoadingMore}
          onSelect={handleSelectItem}
          onLoadMore={() => void handleLoadMore()}
        />

        <AuditNotificationDetail detailPaneRef={detailPaneRef} selectedNotif={selectedNotif} />
      </div>
    </div>
  );
}
