"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { saveSession, normalizeRole } from "@/lib/auth/auth";
import { isDemoLoginEnabled } from "@/lib/auth/demoConfig";
import { LoginSchema } from "@/lib/validations/auth";
import { loginServerAction, demoLoginByRoleServerAction } from "@/lib/actions/auth";
import { BrandLogo } from "@/components/shared/BrandLogo";

function LoginForm() {
  const router = useRouter();
  const showQuickDemo = isDemoLoginEnabled();
  const searchParams = useSearchParams();
  const registeredParam = searchParams.get("registered") === "true";
  const usernameParam = searchParams.get("username") || "";

  const [identifier, setIdentifier] = useState(usernameParam);
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState(
    registeredParam
      ? "Pendaftaran Berhasil! Akun Anda telah dibuat. Silakan masuk untuk melengkapi profil data diri Anda."
      : ""
  );
  const [isLoading, setIsLoading] = useState(false);

  // Reset state saat halaman disembunyikan oleh Next.js 16 <Activity> agar tidak tersangkut saat kembali ke /login
  useEffect(() => {
    return () => {
      setIsLoading(false);
      setErrorMsg("");
      setFieldErrors({});
      setPassword("");
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setFieldErrors({});

    const validation = LoginSchema.safeParse({ identifier, password });
    if (!validation.success) {
      const nextFieldErrors: { identifier?: string; password?: string } = {};
      for (const issue of validation.error.issues) {
        const key = issue.path[0];
        if (key === "identifier" && !nextFieldErrors.identifier) {
          nextFieldErrors.identifier = issue.message;
        }
        if (key === "password" && !nextFieldErrors.password) {
          nextFieldErrors.password = issue.message;
        }
      }
      setFieldErrors(nextFieldErrors);
      setErrorMsg(validation.error.issues[0]?.message || "Input tidak valid.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await loginServerAction(identifier, password);
      if (result.success && result.session) {
        saveSession(result.session);
        const targetRole = result.targetRole || normalizeRole(result.session.role);
        router.replace(`/${targetRole}`);
      } else {
        setErrorMsg(result.message || "Kredensial atau kata sandi tidak valid.");
        setIsLoading(false);
      }
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat menghubungkan ke server.");
      setIsLoading(false);
    }
  };

  const handleQuickDemo = async (role: "nakes" | "staf" | "pasien" | "admin") => {
    setIsLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    setFieldErrors({});
    try {
      const result = await demoLoginByRoleServerAction(role);
      if (result.success && result.session) {
        saveSession(result.session);
        const targetRole = result.targetRole || normalizeRole(result.session.role);
        router.replace(`/${targetRole}`);
        return;
      }
      setErrorMsg(result.message || "Gagal melakukan demo login otomatis.");
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat menghubungkan ke server autentikasi.");
    }
    setIsLoading(false);
  };

  return (
    <main
      id="main-content"
      className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 sm:p-6 font-sans text-slate-800 antialiased"
    >
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6">
        {/* Navigation back to landing */}
        <nav aria-label="Navigasi halaman masuk" className="flex items-center justify-between pb-2 border-b border-slate-100">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-md px-1 py-0.5 transition"
          >
            ← Kembali ke Beranda
          </Link>
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            Sistem Siap
          </span>
        </nav>

        {/* Brand Header */}
        <BrandLogo
          variant="stacked"
          size="lg"
          asHeading
          subtitle="Hospital Information System & Zero-Trust Gateway"
        />

        {successMsg && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold leading-relaxed"
          >
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div
            id="login-form-error"
            role="alert"
            aria-live="assertive"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold leading-relaxed"
          >
            {errorMsg}
          </div>
        )}

        {/* Formulir Masuk */}
        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-identifier"
              className="block text-xs font-bold text-slate-700 uppercase mb-1"
            >
              NIK / Username / Email
            </label>
            <input
              id="login-identifier"
              name="identifier"
              type="text"
              required
              autoComplete="username"
              aria-invalid={Boolean(fieldErrors.identifier)}
              aria-describedby={
                fieldErrors.identifier ? "login-identifier-error" : "login-identifier-hint"
              }
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldErrors.identifier) {
                  setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                }
              }}
              placeholder="Contoh: dr_andi, budi, atau 3171012304800001"
              className={`w-full px-4 py-3 rounded-xl border font-semibold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500 transition ${
                fieldErrors.identifier ? "border-red-500 bg-red-50/30" : "border-slate-300"
              }`}
            />
            {fieldErrors.identifier ? (
              <p id="login-identifier-error" role="alert" className="mt-1 text-xs font-semibold text-red-700">
                {fieldErrors.identifier}
              </p>
            ) : (
              <p id="login-identifier-hint" className="mt-1 text-xs text-slate-600">
                Gunakan NIK 16 digit, username terdaftar, atau email aktif Anda.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-slate-700 uppercase mb-1"
            >
              Kata Sandi (Password)
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Masukkan kata sandi"
              className={`w-full px-4 py-3 rounded-xl border font-semibold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500 transition ${
                fieldErrors.password ? "border-red-500 bg-red-50/30" : "border-slate-300"
              }`}
            />
            {fieldErrors.password && (
              <p id="login-password-error" role="alert" className="mt-1 text-xs font-semibold text-red-700">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-red-600/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-red-600 transition-all cursor-pointer disabled:bg-slate-400"
          >
            {isLoading ? "Memverifikasi Otorisasi..." : "Masuk ke Sistem"}
          </button>
        </form>

        {/* Tombol Jalan Pintas Pengujian Role (dikendalikan NEXT_PUBLIC_ENABLE_DEMO_LOGIN) */}
        {showQuickDemo && (
          <section aria-label="Akses cepat pengujian peran demo" className="pt-4 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-600 uppercase text-center mb-3">
              Akses Cepat Pengujian Role (Demo)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickDemo("nakes")}
                className="py-2.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-xl text-xs font-black transition border border-emerald-200 text-center cursor-pointer"
              >
                Dokter (DPJP)
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickDemo("staf")}
                className="py-2.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-black transition border border-amber-200 text-center cursor-pointer"
              >
                Staf Triase
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickDemo("pasien")}
                className="py-2.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-xl text-xs font-black transition border border-blue-200 text-center cursor-pointer"
              >
                Pasien
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickDemo("admin")}
                className="py-2.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-900 rounded-xl text-xs font-black transition border border-purple-200 text-center cursor-pointer"
              >
                Admin
              </button>
            </div>
          </section>
        )}

        {/* Link Pendaftaran Pengguna Baru */}
        <div className="pt-2 text-center space-y-2">
          <p className="text-xs text-slate-600 font-medium">Belum memiliki akun terverifikasi?</p>
          <div className="flex justify-center gap-4 text-xs font-bold text-red-700">
            <Link href="/register/pasien" className="hover:underline">
              Daftar Pasien Baru →
            </Link>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <Link href="/register/nakes" className="hover:underline">
              Daftar Nakes (STR/SIP) →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
