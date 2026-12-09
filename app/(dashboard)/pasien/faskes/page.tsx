import React, { Suspense } from "react";
import { daftarFaskesPublik } from "@/lib/layanan/faskes";
import { KartuCuaca } from "@/components/KartuCuaca";
import { FaskesCatalogClient } from "./FaskesCatalogClient";

export default async function FaskesSearchPage() {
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
