import React, { Suspense } from "react";
import { connection } from "next/server";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { daftarFaskesPublik } from "@/lib/layanan/faskes";
import { KartuCuaca } from "@/components/KartuCuaca";
import { FaskesCatalogClient } from "@/features/faskes/components/FaskesCatalogClient";

async function FaskesSearchContent() {
  await connection();
  const { items, diambilPada } = await daftarFaskesPublik();
  const waktuDiambilWib = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <FaskesCatalogClient
      initialItems={items}
      waktuDiambilWib={waktuDiambilWib}
      cuacaSlot={
        <Suspense
          fallback={
            <p className="mt-2 text-xs font-medium text-slate-500">
              Memuat suhu kampus…
            </p>
          }
        >
          <KartuCuaca />
        </Suspense>
      }
    />
  );
}

export default function FaskesSearchPage() {
  return (
    <Suspense
      fallback={
        <DashboardSkeleton noticeText="Memuat direktori fasilitas kesehatan dari PostgreSQL..." />
      }
    >
      <FaskesSearchContent />
    </Suspense>
  );
}
