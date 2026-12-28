// features/admin/siem/siem-utils.ts
// Konstanta filter & konversi tanggal-waktu lokal untuk konsol SIEM Admin

export const PAGE_SIZE = 10;

export const ACTION_OPTIONS = [
  { value: "ALL", label: "Semua Jenis Event" },
  { value: "IDOR_BLOCKED", label: "IDOR_BLOCKED (Blokir BOLA)" },
  { value: "HMAC_MISMATCH", label: "HMAC_MISMATCH (Integritas Gagal)" },
  { value: "BREAK_GLASS_ACCESS", label: "BREAK_GLASS_ACCESS (Darurat IGD)" },
  { value: "QUARANTINE_FASKES", label: "QUARANTINE_FASKES (Kill-Switch)" },
  { value: "REVOKE_CONSENT", label: "REVOKE_CONSENT (Cabut Izin)" },
  { value: "WRITE_RME", label: "WRITE_RME (Penulisan RME)" },
  { value: "VIEW_RME", label: "VIEW_RME (Akses Baca RME)" },
  { value: "ASSIGN_DPJP", label: "ASSIGN_DPJP (Penugasan Dokter)" },
  { value: "CHECK_IN_TRIAGE", label: "CHECK_IN_TRIAGE (Admisi/Triase)" },
  { value: "LOGIN", label: "LOGIN (Autentikasi)" },
  { value: "HMAC_VERIFIED", label: "HMAC_VERIFIED (Integritas Sah)" },
] as const;

export const ROLE_OPTIONS = [
  { value: "ALL", label: "Semua Peran" },
  { value: "pasien", label: "Pasien" },
  { value: "nakes", label: "Dokter (Nakes)" },
  { value: "staf", label: "Staf Triase" },
  { value: "admin", label: "Admin" },
] as const;

export function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function localInputToIso(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}
