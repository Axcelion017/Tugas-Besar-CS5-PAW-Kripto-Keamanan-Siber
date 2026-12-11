import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { FormMasuk } from "./form-masuk";

export const metadata: Metadata = {
  title: "Masuk | JagaMedis",
  description: "Masuk ke akun JagaMedis menggunakan email dan kata sandi.",
};

export default function MasukPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div className="space-y-3">
          <Link href="/" className="inline-block">
            <BrandLogo size="md" subtitle="Autentikasi Akun" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Masuk Akun
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Gunakan email dan kata sandi terdaftar untuk mengakses dasbor.
            </p>
          </div>
        </div>

        <FormMasuk />
      </div>
    </main>
  );
}
