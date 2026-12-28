import type { Faskes } from "@/lib/types";

export function formatFaskesType(tipe: string): Faskes["tipe"] {
  if (tipe === "KLINIK_PRATAMA" || tipe === "Klinik Pratama") return "Klinik Pratama";
  if (tipe === "PUSKESMAS" || tipe === "Puskesmas") return "Puskesmas";
  return "Rumah Sakit";
}
