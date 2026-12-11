import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { TombolKeluar } from "@/components/TombolKeluar";
import { sesiWajib } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { daftarItemMilik } from "@/lib/layanan/item";
import { FormBuatItem } from "./form-buat-item";
import { FormHapusItem } from "./form-hapus-item";

export const metadata: Metadata = {
  title: "Dasbor | JagaMedis",
  description: "Dasbor item faskes sesuai cakupan otorisasi pengguna.",
};

function DasborSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] px-6 py-10">
      <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
        <div className="h-14 rounded-2xl bg-slate-200" />
        <div className="h-28 rounded-2xl bg-slate-200" />
        <div className="h-64 rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}

async function KontenDasbor() {
  const pengguna = await sesiWajib();
  const items = await daftarItemMilik(pengguna);
  const kelolaSemua = boleh(pengguna, "item:kelola-semua");

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="inline-block">
            <BrandLogo size="sm" subtitle="Dasbor Otorisasi" />
          </Link>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-900">{pengguna.name}</p>
              <p className="text-[11px] text-slate-500">{pengguna.email}</p>
            </div>
            <span className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              {pengguna.peran}
            </span>
            <TombolKeluar />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Dasbor Item Faskes
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {kelolaSemua
                ? "Anda masuk sebagai ADMIN dengan cakupan penuh atas seluruh item faskes."
                : "Anda masuk sebagai PENGGUNA; hanya item faskes milik akun Anda yang ditampilkan."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total dalam Cakupan
            </p>
            <p className="text-2xl font-black text-slate-900">{items.length}</p>
          </div>
        </section>

        {boleh(pengguna, "item:buat") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Tambah Item Faskes Baru
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Pemilik item otomatis diisi dari sesi aktif di sisi server.
              </p>
            </div>
            <FormBuatItem />
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              Daftar Faskes ({items.length})
            </h2>
            <span className="text-xs text-slate-500">
              Filter DAL: {kelolaSemua ? "Semua Faskes ({})" : `pemilikId = ${pengguna.id}`}
            </span>
          </div>

          {items.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                Belum ada item faskes dalam cakupan akun Anda.
              </p>
              <p className="text-xs text-slate-500">
                Item yang Anda buat akan otomatis terikat ke ID pengguna Anda (
                <code className="font-mono">{pengguna.id}</code>).
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-6 py-3 font-bold">Kode</th>
                    <th className="px-6 py-3 font-bold">Nama Faskes</th>
                    <th className="px-6 py-3 font-bold">Tipe</th>
                    <th className="px-6 py-3 font-bold">Kota</th>
                    <th className="px-6 py-3 font-bold">Pemilik</th>
                    <th className="px-6 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-mono text-xs text-slate-600">
                        {item.kodeFaskes}
                      </td>
                      <td className="px-6 py-3 font-semibold text-slate-900">
                        {item.nama}
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600">
                        {item.tipe}
                      </td>
                      <td className="px-6 py-3 text-slate-600">{item.kota}</td>
                      <td className="px-6 py-3 text-xs text-slate-600">
                        {item.pemilik ? item.pemilik.email : "Data Sistem"}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <FormHapusItem id={item.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function DasborPage() {
  return (
    <Suspense fallback={<DasborSkeleton />}>
      <KontenDasbor />
    </Suspense>
  );
}
