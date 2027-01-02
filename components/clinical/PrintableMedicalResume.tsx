"use client";

import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import type { PrintableRecordData } from "./print/types";
import { PrintResumeHeader } from "./print/PrintResumeHeader";
import { PrintResumeClinicalBody } from "./print/PrintResumeClinicalBody";

export type { PrintableRecordData } from "./print/types";

interface PrintableMedicalResumeProps {
  data: PrintableRecordData;
  onClose?: () => void;
}

export function PrintableMedicalResume({ data, onClose }: PrintableMedicalResumeProps) {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.body.classList.add("jagamedis-printing-resume");
    return () => {
      document.body.classList.remove("jagamedis-printing-resume");
    };
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const formattedTotal = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(data.billing?.totalBiaya || 235000);

  const modalContent = (
    <div
      id="jagamedis-print-portal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onClick={(event) => {
        if (event.target === event.currentTarget && onClose) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overscroll-contain print:p-0 print:bg-white print:static print:block"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] border border-slate-300 overflow-hidden flex flex-col print:max-w-none print:max-h-none print:overflow-visible print:border-none print:shadow-none print:rounded-none">
        <div className="sticky top-0 z-10 shrink-0 px-3 py-3 sm:px-4 sm:py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 print:hidden border-b border-slate-800">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold min-w-0 flex-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span id={headingId} className="truncate">
              Dokumen Administratif Resume Medis Elektronik (Permenkes RI No. 24/2022)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 sm:px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-sm whitespace-nowrap"
            >
              Cetak / PDF
            </button>
            {onClose && (
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup dokumen resume medis (Tekan Escape)"
                title="Tutup Dokumen (Esc)"
                className="px-3 py-2 sm:px-4 bg-slate-800 hover:bg-red-700 text-white rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition cursor-pointer border border-slate-600 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-white"
              >
                ✕ Tutup Dokumen
              </button>
            )}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 overscroll-contain print:overflow-visible">
          <div className="p-8 md:p-12 space-y-6 text-slate-900 text-xs font-sans print:p-6 print:text-[10px] leading-relaxed">
            <PrintResumeHeader data={data} />
            <PrintResumeClinicalBody data={data} formattedTotal={formattedTotal} />
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}
