// features/tickets/components/ticket-constants.ts
// Konstanta kategori, status metadata, & tipe bersama domain tiket kendala (Pasien & Admin)

import { IconFileText, IconMessageSquare, IconRefreshCw, IconTool } from "@/components/ui/Icons";

export type TicketCategory = "BUG" | "SYNC_FAIL" | "DATA_MISMATCH" | "OTHER";
export type TicketStatus = "OPEN" | "INVESTIGATING" | "RESOLVED";

export interface PatientTicketRow {
  id: string;
  pengirimId: string;
  pengirimNama: string;
  kategori: TicketCategory;
  judul: string;
  deskripsi: string;
  status: TicketStatus;
  createdAt: string;
}

export const CATEGORY_OPTIONS: Array<{
  id: TicketCategory;
  label: string;
  desc: string;
  icon: typeof IconFileText;
}> = [
  {
    id: "DATA_MISMATCH",
    label: "Ketidaksesuaian Data",
    desc: "Biodata, NIK, atau catatan faskes tidak cocok",
    icon: IconFileText,
  },
  {
    id: "SYNC_FAIL",
    label: "Gagal Sinkron / Dekripsi",
    desc: "Berkas RME gagal dibuka atau belum tersinkron",
    icon: IconRefreshCw,
  },
  {
    id: "BUG",
    label: "Kendala Tampilan / Bug",
    desc: "Tombol tidak merespons atau tampilan rusak",
    icon: IconTool,
  },
  {
    id: "OTHER",
    label: "Laporan Lainnya",
    desc: "Keberatan akses, pertanyaan, atau bantuan umum",
    icon: IconMessageSquare,
  },
];

export function getCategoryLabel(cat: TicketCategory): string {
  return CATEGORY_OPTIONS.find((c) => c.id === cat)?.label || "Lainnya";
}

export function getStatusMeta(status: TicketStatus): {
  label: string;
  badgeClass: string;
  borderClass: string;
} {
  if (status === "RESOLVED") {
    return {
      label: "Terselesaikan",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      borderClass: "border-l-emerald-600",
    };
  }
  if (status === "INVESTIGATING") {
    return {
      label: "Sedang Diinvestigasi",
      badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
      borderClass: "border-l-blue-600",
    };
  }
  return {
    label: "Menunggu Respons",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    borderClass: "border-l-amber-500",
  };
}
