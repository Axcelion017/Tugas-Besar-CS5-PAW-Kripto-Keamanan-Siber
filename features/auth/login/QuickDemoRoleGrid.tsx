"use client";

import React from "react";

interface QuickDemoRoleGridProps {
  isLoading: boolean;
  onSelectRole: (role: "nakes" | "staf" | "pasien" | "admin") => void;
}

export function QuickDemoRoleGrid({ isLoading, onSelectRole }: QuickDemoRoleGridProps) {
  return (
    <section aria-label="Akses cepat pengujian peran demo" className="pt-4 border-t border-slate-100">
      <p className="text-xs font-bold text-slate-600 uppercase text-center mb-3">
        Akses Cepat Pengujian Role (Demo)
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onSelectRole("nakes")}
          className="py-2.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-xl text-xs font-black transition border border-emerald-200 text-center cursor-pointer"
        >
          Dokter (DPJP)
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onSelectRole("staf")}
          className="py-2.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-black transition border border-amber-200 text-center cursor-pointer"
        >
          Staf Triase
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onSelectRole("pasien")}
          className="py-2.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-xl text-xs font-black transition border border-blue-200 text-center cursor-pointer"
        >
          Pasien
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onSelectRole("admin")}
          className="py-2.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-900 rounded-xl text-xs font-black transition border border-purple-200 text-center cursor-pointer"
        >
          Admin
        </button>
      </div>
    </section>
  );
}
