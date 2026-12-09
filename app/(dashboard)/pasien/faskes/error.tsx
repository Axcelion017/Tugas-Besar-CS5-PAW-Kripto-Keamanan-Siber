"use client";

import React, { useEffect } from "react";
import { IconAlertTriangle } from "@/components/ui/Icons";

export default function FaskesCatalogError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main
      role="alert"
      className="my-8 mx-auto max-w-xl rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm space-y-4"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-700">
        <IconAlertTriangle size={22} />
      </div>

      <div className="space-y-1.5">
        <h1 className="text-xl font-black tracking-tight text-slate-900">
          Katalog gagal dimuat
        </h1>
        <p className="text-xs font-medium text-slate-600">
          Periksa koneksi Anda, lalu coba lagi.
        </p>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white transition hover:bg-black cursor-pointer"
        >
          Coba lagi
        </button>
      </div>
    </main>
  );
}
