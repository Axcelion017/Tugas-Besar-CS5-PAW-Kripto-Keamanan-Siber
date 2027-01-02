import React from "react";
import { connection } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";

function formatJamMenitWib(waktu: string): string {
  const bagianWaktu = waktu.includes("T") ? waktu.split("T")[1] : waktu;
  return bagianWaktu.slice(0, 5);
}

/**
 * Server Component asinkron (tidak di-cache) yang menampilkan kondisi suhu terkini
 * dari Open-Meteo atau pesan degradasi anggun ketika layanan cuaca tidak tersedia.
 */
export async function KartuCuaca() {
  await connection();
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="mt-2 inline-flex items-center rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
      >
        Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  const jamMenit = formatJamMenitWib(cuaca.waktu);

  return (
    <p className="mt-2 inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
      Suhu di sekitar kampus: <strong className="mx-1 font-bold text-slate-900">{cuaca.suhuC} °C</strong>
      (data pukul {jamMenit} WIB, sumber Open-Meteo)
    </p>
  );
}
