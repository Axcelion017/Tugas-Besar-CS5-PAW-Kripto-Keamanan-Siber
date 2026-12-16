import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ambilDetailItemKatalog } from "@/lib/layanan/katalog-item";

type PageProps = {
  params: Promise<{ id: string }>;
};

function KatalogDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200" />
        <div className="h-56 rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}

async function KontenDetailKatalog({ params }: PageProps) {
  await connection();
  const { id } = await params;
  const item = await ambilDetailItemKatalog(id);

  if (!item) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="inline-block">
            <BrandLogo size="sm" subtitle="Katalog Item Faskes" />
          </Link>
          <Link
            href="/dasbor"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Ke Dasbor
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="font-mono text-xs text-slate-500">
                {item.id} &middot; {item.kodeFaskes}
              </p>
              <h1 className="mt-1 text-2xl font-black text-slate-900 tracking-tight">
                {item.nama}
              </h1>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
                item.status === "ACTIVE"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              {item.status === "ACTIVE" ? "Tersedia (ACTIVE)" : "Tidak Tersedia (QUARANTINED)"}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Tipe</dt>
              <dd className="mt-1 font-medium text-slate-800">{item.tipe}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Kota</dt>
              <dd className="mt-1 font-medium text-slate-800">{item.kota}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Kontak</dt>
              <dd className="mt-1 font-medium text-slate-800">{item.kontak}</dd>
            </div>
          </dl>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Deskripsi / Alamat Layanan
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {item.alamat}
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}

export default function KatalogDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<KatalogDetailSkeleton />}>
      <KontenDetailKatalog params={params} />
    </Suspense>
  );
}
