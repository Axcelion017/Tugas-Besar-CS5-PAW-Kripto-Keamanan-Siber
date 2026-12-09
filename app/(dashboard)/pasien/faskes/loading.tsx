import React from "react";

/**
 * Kerangka pemuatan katalog faskes yang mencerminkan tata letak akhir
 * (header, 3 kartu ringkasan, panel filter, dan grid 2 kolom kartu faskes).
 */
export default function FaskesCatalogLoading() {
  return (
    <main aria-busy="true" className="space-y-6">
      <span className="sr-only">Memuat katalog…</span>

      {/* Kerangka Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 flex-1">
          <div className="h-3 w-40 rounded-md bg-slate-200 animate-pulse" />
          <div className="h-7 w-80 max-w-full rounded-xl bg-slate-200 animate-pulse" />
          <div className="h-3.5 w-96 max-w-full rounded-md bg-slate-200/80 animate-pulse" />
          <div className="h-3.5 w-48 rounded-md bg-slate-200/80 animate-pulse" />
          <div className="h-7 w-72 max-w-full rounded-xl bg-slate-200/70 animate-pulse" />
        </div>
        <div className="h-10 w-44 rounded-xl bg-slate-200 animate-pulse shrink-0" />
      </div>

      {/* Kerangka Ringkasan 3 Kartu */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-slate-200 animate-pulse" />
              <div className="h-7 w-12 rounded bg-slate-200 animate-pulse" />
              <div className="h-3 w-36 rounded bg-slate-200/70 animate-pulse" />
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-200 animate-pulse" />
          </div>
        ))}
      </div>

      {/* Kerangka Panel Filter */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 h-10 rounded-xl bg-slate-200 animate-pulse" />
          <div className="lg:col-span-3 h-10 rounded-xl bg-slate-200 animate-pulse" />
          <div className="lg:col-span-3 h-10 rounded-xl bg-slate-200 animate-pulse" />
        </div>
        <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-7 w-24 rounded-xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      </div>

      {/* Kerangka Grid Kartu Faskes (2 kolom sesuai layout katalog) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
                <div className="h-5 w-56 rounded bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-64 rounded bg-slate-200/80 animate-pulse" />
              </div>
              <div className="h-6 w-16 rounded-full bg-slate-200 animate-pulse" />
            </div>
            <div className="h-14 w-full rounded-2xl bg-slate-100 animate-pulse" />
            <div className="flex flex-wrap gap-1.5">
              <div className="h-5 w-24 rounded-lg bg-slate-200 animate-pulse" />
              <div className="h-5 w-28 rounded-lg bg-slate-200 animate-pulse" />
              <div className="h-5 w-20 rounded-lg bg-slate-200 animate-pulse" />
            </div>
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div className="h-3.5 w-32 rounded bg-slate-200 animate-pulse" />
              <div className="h-8 w-36 rounded-xl bg-slate-200 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
