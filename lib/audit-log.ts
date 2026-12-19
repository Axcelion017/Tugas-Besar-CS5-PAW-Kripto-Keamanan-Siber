import "server-only";
import { emitStructuredSiemEvent } from "@/lib/audit/siem-emitter";

export type JenisKejadianKeamanan =
  | "akses_ditolak"
  | "login_gagal"
  | "validasi_gagal"
  | "batas_laju_terlampaui"
  | "eskalasi_ditolak";

export type DetailKejadianKeamanan = Record<string, string | number | boolean | null | undefined>;

const KUNCI_SENSITIF = /(password|sandi|token|cookie|secret|authorization|key)/i;

function sanitasiDetail(detail: DetailKejadianKeamanan): Record<string, string | number | boolean | null> {
  const bersih: Record<string, string | number | boolean | null> = {};
  for (const [kunci, nilai] of Object.entries(detail)) {
    if (nilai === undefined) continue;
    if (KUNCI_SENSITIF.test(kunci)) {
      bersih[kunci] = "[DISENSOR]";
      continue;
    }
    bersih[kunci] = nilai;
  }
  return bersih;
}

/**
 * Mencatat kejadian keamanan terstruktur (JSON single-line) tanpa membocorkan rahasia.
 * Digunakan untuk audit deteksi IDOR/BFLA (OWASP A01 & A09).
 */
export function catatKejadian(
  jenis: JenisKejadianKeamanan,
  detail: DetailKejadianKeamanan
): void {
  const detailBersih = sanitasiDetail(detail);
  const entri = {
    waktu: new Date().toISOString(),
    level: "WARN",
    jenis,
    ...detailBersih,
  };

  console.warn(JSON.stringify(entri));

  emitStructuredSiemEvent({
    severity: jenis === "akses_ditolak" || jenis === "eskalasi_ditolak" ? "CRITICAL" : "WARN",
    action: jenis.toUpperCase(),
    actorId: typeof detailBersih.userId === "string" ? detailBersih.userId : null,
    actorName: typeof detailBersih.userId === "string" ? detailBersih.userId : "anonymous",
    actorRole: "unknown",
    targetResource: typeof detailBersih.rute === "string" ? detailBersih.rute : "api-v1",
    ipAddress:
      typeof detailBersih.ipAddress === "string"
        ? detailBersih.ipAddress
        : typeof detailBersih.ip === "string"
          ? detailBersih.ip
          : "127.0.0.1",
    detail: JSON.stringify(detailBersih),
  });
}
