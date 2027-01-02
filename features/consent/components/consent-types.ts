// features/consent/components/consent-types.ts
// Tipe & helper pemetaan izin akses UU PDP pasien

export interface GrantRow {
  id: string;
  pasienId: string;
  entityId: string;
  entityNama: string;
  entityType: "DOKTER" | "FASKES";
  scope: string;
  validUntilIso: string;
  validUntilFormatted: string;
  isRevoked: boolean;
  isExpired: boolean;
  createdAt: string;
}

export interface DbDoctorOption {
  id: string;
  name: string;
  specialty: string;
  faskesNama: string;
  faskesStatus?: string;
}

export interface DbFaskesOption {
  id: string;
  nama: string;
  tipe: string;
  kota: string;
  status: string;
}

export const DURATION_OPTIONS = [
  { days: 1, label: "1 Hari", desc: "Konsultasi singkat" },
  { days: 3, label: "3 Hari", desc: "Pemeriksaan lanjutan" },
  { days: 7, label: "7 Hari", desc: "1 minggu perawatan" },
  { days: 30, label: "30 Hari", desc: "Rujukan rawat jalan" },
] as const;

export function formatFaskesType(tipe: string): string {
  if (tipe === "RUMAH_SAKIT") return "Rumah Sakit";
  if (tipe === "KLINIK_PRATAMA") return "Klinik Pratama";
  if (tipe === "PUSKESMAS") return "Puskesmas";
  return tipe;
}

interface RawGrant {
  id: string;
  patientId: string;
  entityId: string;
  entityName: string;
  entityType: string;
  scope: string;
  validUntil: Date | string;
  isRevoked: boolean;
  createdAt: Date | string;
}

export function mapGrantRows(rows: unknown[]): GrantRow[] {
  const nowMs = Date.now();
  return (rows as RawGrant[]).map((g) => {
    const validDate = new Date(g.validUntil);
    return {
      id: g.id,
      pasienId: g.patientId,
      entityId: g.entityId,
      entityNama: g.entityName,
      entityType: g.entityType === "FASKES" ? "FASKES" : "DOKTER",
      scope: g.scope,
      validUntilIso: validDate.toISOString(),
      validUntilFormatted: validDate.toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      isRevoked: g.isRevoked,
      isExpired: !g.isRevoked && validDate.getTime() < nowMs,
      createdAt: new Date(g.createdAt).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    };
  });
}
