// components/shared/nav-config.ts
// Konfigurasi menu navigasi berbasis peran (Open/Closed Principle — OCP)

import type { ComponentType } from "react";
import {
  IconActivity,
  IconSearch,
  IconCalendar,
  IconFileText,
  IconShield,
  IconEye,
  IconMessageSquare,
  IconStethoscope,
  IconSend,
  IconRefreshCw,
  IconBarChart,
  IconBuilding,
  IconAlertTriangle,
  IconTool,
  IconUsers,
} from "@/components/ui/Icons";

export type CanonicalNavRole = "pasien" | "nakes" | "staf" | "admin";

export interface RoleNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; size?: number }>;
}

export interface RoleNavTheme {
  label: string;
  badgeColor: string;
  links: RoleNavItem[];
}

export const ROLE_NAV_CONFIG: Record<CanonicalNavRole, RoleNavTheme> = {
  pasien: {
    label: "Pasien Terdaftar",
    badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
    links: [
      { href: "/pasien", label: "Ringkasan Kesehatan", icon: IconActivity },
      { href: "/pasien/profil", label: "Profil & e-KYC", icon: IconUsers },
      { href: "/pasien/faskes", label: "Pencarian Faskes", icon: IconSearch },
      { href: "/pasien/booking", label: "Booking Pemeriksaan", icon: IconCalendar },
      { href: "/pasien/rekam-medis", label: "Rekam Medis (RME)", icon: IconFileText },
      { href: "/pasien/consent", label: "Izin Akses (Consent)", icon: IconShield },
      { href: "/pasien/audit-log", label: "Notifikasi Akses Medis", icon: IconEye },
      { href: "/pasien/tiket-kendala", label: "Laporan Kendala", icon: IconMessageSquare },
    ],
  },
  nakes: {
    label: "Dokter Penanggung Jawab (DPJP)",
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
    links: [
      { href: "/nakes", label: "Antrean & Jadwal Hari Ini", icon: IconStethoscope },
      { href: "/nakes/jadwal", label: "Jadwal Praktik Mingguan", icon: IconCalendar },
      { href: "/nakes/pasien-lookup", label: "Daftar Pasien & Rekam Medis", icon: IconSearch },
      { href: "/nakes/rujukan", label: "Surat Rujukan Digital", icon: IconSend },
      { href: "/nakes/kunci-digital", label: "Kunci & Tanda Tangan Digital", icon: IconShield },
      { href: "/nakes/offline-sync", label: "Status Sinkronisasi Offline", icon: IconRefreshCw },
    ],
  },
  staf: {
    label: "Staf Nakes (Triase & Admisi)",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    links: [
      { href: "/staf", label: "Admisi & Check-in Antrean", icon: IconCalendar },
      { href: "/staf/triase", label: "Triase & Tanda Vital Awal", icon: IconActivity },
      { href: "/staf/assign-dpjp", label: "Pengarahan Dokter (DPJP)", icon: IconUsers },
      { href: "/staf/rujukan", label: "Administrasi Rujukan Faskes", icon: IconSend },
    ],
  },
  admin: {
    label: "Admin Regulator (Kemenkes)",
    badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
    links: [
      { href: "/admin", label: "Ringkasan Eksekutif", icon: IconBarChart },
      { href: "/admin/verifikasi-kyc", label: "Verifikasi Visual e-KYC", icon: IconShield },
      { href: "/admin/verifikasi-kyd", label: "Verifikasi Dokumen e-KYD", icon: IconFileText },
      { href: "/admin/faskes", label: "Master Faskes & Kill-Switch", icon: IconBuilding },
      { href: "/admin/siem-monitor", label: "SIEM Live Security Feed", icon: IconAlertTriangle },
      { href: "/admin/incident-center", label: "Pusat Kendala & Trouble", icon: IconTool },
    ],
  },
};

export const ROLE_ROOT_PATHS = new Set(["/pasien", "/nakes", "/admin", "/staf"]);
