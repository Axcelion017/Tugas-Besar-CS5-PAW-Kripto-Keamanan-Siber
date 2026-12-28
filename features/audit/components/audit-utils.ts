// features/audit/components/audit-utils.ts
// Tipe, konstanta filter, & pemetaan judul aktivitas audit log pasien

export interface PatientNotification {
  id: string;
  senderName: string;
  senderRole: string;
  senderFaskes: string;
  action: string;
  actionTitle: string;
  message: string;
  targetDoc: string;
  timestamp: string;
  severity: "INFO" | "WARN";
}

export const BATCH_SIZE = 5;

export const ACTION_OPTIONS = [
  { value: "ALL", label: "Semua Aktivitas" },
  { value: "VIEW_RME", label: "Pembukaan Rekam Medis" },
  { value: "WRITE_RME", label: "Penulisan Rekam Medis" },
  { value: "REVOKE_CONSENT", label: "Pencabutan Izin (Revoke)" },
  { value: "BREAK_GLASS_ACCESS", label: "Akses Darurat IGD" },
  { value: "IDOR_BLOCKED", label: "Blokir Akses Tidak Sah" },
  { value: "HMAC_MISMATCH", label: "Peringatan Integritas" },
  { value: "ASSIGN_DPJP", label: "Penugasan Dokter DPJP" },
  { value: "CHECK_IN_TRIAGE", label: "Check-In & Triase" },
  { value: "LOGIN", label: "Masuk Akun" },
] as const;

export function mapAuditActionTitle(action: string): string {
  switch (action) {
    case "VIEW_RME":
      return "Dokter Membuka & Memeriksa Rekam Medis Anda";
    case "WRITE_RME":
      return "Rekam Medis Klinis Baru Ditandatangani Dokter";
    case "REVOKE_CONSENT":
      return "Pencabutan Izin Akses Medis (1-Click Revoke)";
    case "BREAK_GLASS_ACCESS":
      return "Akses Darurat IGD (Break-Glass Protocol)";
    case "IDOR_BLOCKED":
      return "Percobaan Akses Tidak Sah Berhasil Diblokir (BOLA Guard)";
    case "HMAC_MISMATCH":
      return "Peringatan Integritas Kriptografi (HMAC Mismatch)";
    case "HMAC_VERIFIED":
      return "Integritas Berkas Rekam Medis Terverifikasi";
    case "CHECK_IN_TRIAGE":
      return "Check-In Loket & Pengkajian Triase Tanda Vital";
    case "ASSIGN_DPJP":
      return "Penunjukan Dokter DPJP Terverifikasi PIN";
    case "QUARANTINE_FASKES":
      return "Status Keamanan Faskes Diperbarui Regulator";
    case "LOGIN":
      return "Sesi Masuk Akun Anda Berhasil";
    default:
      return "Aktivitas Akses Berkas Medis";
  }
}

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

export function mapRawAuditLogs(
  rawList: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    detail: string;
    targetResource: string;
    timestamp: Date | string;
    severity: string;
  }>
): PatientNotification[] {
  return rawList.map((log) => ({
    id: log.id,
    senderName: log.actorName,
    senderRole: log.actorRole.toUpperCase(),
    senderFaskes: "JagaMedis Audit Trail",
    action: log.action,
    actionTitle: mapAuditActionTitle(log.action),
    message: log.detail,
    targetDoc: log.targetResource,
    timestamp: new Date(log.timestamp).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    severity: log.severity === "CRITICAL" || log.severity === "WARN" ? "WARN" : "INFO",
  }));
}
