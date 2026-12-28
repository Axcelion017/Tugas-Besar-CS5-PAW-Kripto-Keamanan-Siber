"use client";

import React from "react";
import { BATCH_SIZE, type PatientNotification } from "./audit-utils";

interface AuditInboxListProps {
  notifications: PatientNotification[];
  selectedNotifId: string | null;
  totalFiltered: number;
  isLoading: boolean;
  isLoadingMore: boolean;
  onSelect: (item: PatientNotification) => void;
  onLoadMore: () => void;
}

export function AuditInboxList({
  notifications,
  selectedNotifId,
  totalFiltered,
  isLoading,
  isLoadingMore,
  onSelect,
  onLoadMore,
}: AuditInboxListProps) {
  const remainingCount = Math.max(0, totalFiltered - notifications.length);

  return (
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
            const isSelected = selectedNotifId === item.id;
            const isWarning = item.severity === "WARN";

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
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

                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{item.message}</p>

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
            onClick={onLoadMore}
            className="w-full py-2 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer"
          >
            {isLoadingMore
              ? "Memuat 5 pesan berikutnya..."
              : `Muat ${Math.min(BATCH_SIZE, remainingCount)} Pesan Berikutnya (${remainingCount} tersisa)`}
          </button>
        </div>
      )}
    </div>
  );
}
