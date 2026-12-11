"use client";

import { useActionState } from "react";
import { buatItem, type ItemActionState } from "./actions";

const initialState: ItemActionState = {};

export function FormBuatItem() {
  const [state, formAction, pending] = useActionState(buatItem, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {state.success}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="item-nama"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            Nama Faskes
          </label>
          <input
            id="item-nama"
            name="nama"
            type="text"
            required
            placeholder="Klinik Pratama Sehat"
            aria-invalid={Boolean(state.fieldErrors?.nama)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="item-tipe"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            Tipe Faskes
          </label>
          <select
            id="item-tipe"
            name="tipe"
            defaultValue="KLINIK_PRATAMA"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="KLINIK_PRATAMA">Klinik Pratama</option>
            <option value="RUMAH_SAKIT">Rumah Sakit</option>
            <option value="PUSKESMAS">Puskesmas</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="item-kota"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            Kota
          </label>
          <input
            id="item-kota"
            name="kota"
            type="text"
            required
            placeholder="Yogyakarta"
            aria-invalid={Boolean(state.fieldErrors?.kota)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="item-kontak"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            Kontak
          </label>
          <input
            id="item-kontak"
            name="kontak"
            type="text"
            required
            placeholder="0274-555123"
            aria-invalid={Boolean(state.fieldErrors?.kontak)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="item-alamat"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Alamat Lengkap
        </label>
        <input
          id="item-alamat"
          name="alamat"
          type="text"
          required
          placeholder="Jl. Kesehatan No. 12, Sleman"
          aria-invalid={Boolean(state.fieldErrors?.alamat)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {pending ? "Menyimpan..." : "Tambah Item Faskes"}
        </button>
      </div>
    </form>
  );
}
