"use client";

import { useActionState } from "react";
import Link from "next/link";
import { masuk, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export function FormMasuk() {
  const [state, formAction, pending] = useActionState(masuk, initialState);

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

      <div className="space-y-1.5">
        <label
          htmlFor="masuk-email"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Email
        </label>
        <input
          id="masuk-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(state.error)}
          placeholder="nama@contoh.test"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="masuk-password"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Kata Sandi
        </label>
        <input
          id="masuk-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          maxLength={128}
          aria-invalid={Boolean(state.error)}
          placeholder="Minimal 8 karakter"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>

      <p className="text-center text-xs text-slate-600">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-bold text-red-600 hover:underline">
          Daftar sekarang
        </Link>
      </p>
    </form>
  );
}
