import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = {
  title: "Daftar | JagaMedis",
  description: "Buat akun baru pada sistem JagaMedis.",
};

export default function DaftarPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div className="space-y-3">
          <Link href="/" className="inline-block">
            <BrandLogo size="md" subtitle="Pendaftaran Akun" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Daftar Akun Baru
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Lengkapi nama, email, dan kata sandi (minimal 8 karakter).
            </p>
          </div>
        </div>

        <FormDaftar />
      </div>
    </main>
  );
}
