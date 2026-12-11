"use client";

import { useActionState } from "react";
import Link from "next/link";
import { daftar, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export function FormDaftar() {
  const [state, formAction, pending] = useActionState(daftar, initialState);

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
          htmlFor="daftar-name"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Nama Lengkap
        </label>
        <input
          id="daftar-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          aria-invalid={Boolean(state.fieldErrors?.name)}
          aria-describedby={state.fieldErrors?.name ? "daftar-name-error" : undefined}
          placeholder="Nama lengkap Anda"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        {state.fieldErrors?.name && (
          <p id="daftar-name-error" className="text-xs font-medium text-red-600">
            {state.fieldErrors.name}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="daftar-email"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Email
        </label>
        <input
          id="daftar-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={state.fieldErrors?.email ? "daftar-email-error" : undefined}
          placeholder="nama@contoh.test"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        {state.fieldErrors?.email && (
          <p id="daftar-email-error" className="text-xs font-medium text-red-600">
            {state.fieldErrors.email}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="daftar-password"
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Kata Sandi
        </label>
        <input
          id="daftar-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={
            state.fieldErrors?.password ? "daftar-password-error" : undefined
          }
          placeholder="Minimal 8 karakter"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        {state.fieldErrors?.password && (
          <p id="daftar-password-error" className="text-xs font-medium text-red-600">
            {state.fieldErrors.password}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Mendaftarkan..." : "Daftar"}
      </button>

      <p className="text-center text-xs text-slate-600">
        Sudah memiliki akun?{" "}
        <Link href="/masuk" className="font-bold text-red-600 hover:underline">
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}
