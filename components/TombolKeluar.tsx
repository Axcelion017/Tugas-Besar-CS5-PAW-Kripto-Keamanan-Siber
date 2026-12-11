"use client";

import { useFormStatus } from "react-dom";
import { keluar } from "@/app/(auth)/actions";

function SubmitKeluar() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="px-3 sm:px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition whitespace-nowrap disabled:opacity-60 cursor-pointer"
    >
      {pending ? "Keluar..." : "Keluar"}
    </button>
  );
}

export function TombolKeluar() {
  return (
    <form action={keluar}>
      <SubmitKeluar />
    </form>
  );
}
