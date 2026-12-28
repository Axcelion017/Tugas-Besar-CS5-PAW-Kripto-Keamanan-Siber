// lib/types/admin.ts
// Tipe domain Izin Akses UU PDP, Audit SIEM, Verifikasi e-KYC/e-KYD, & Tiket Kendala

export interface AccessGrant {
  id: string;
  pasienId: string;
  pasienNama: string;
  entityId: string;
  entityNama: string;
  entityType: "DOKTER" | "FASKES";
  scope: string;
  validUntil: string;
  isRevoked: boolean;
  createdAt: string;
  isBreakGlass?: boolean;
}

export type AuditAction =
  | "LOGIN"
  | "VIEW_RME"
  | "WRITE_RME"
  | "IDOR_BLOCKED"
  | "HMAC_VERIFIED"
  | "HMAC_MISMATCH"
  | "REVOKE_CONSENT"
  | "QUARANTINE_FASKES"
  | "BREAK_GLASS_ACCESS"
  | "CHECK_IN_TRIAGE"
  | "ASSIGN_DPJP";

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: "PASIEN" | "NAKES" | "ADMIN" | "STAF" | "GATEWAY";
  action: AuditAction;
  targetResource: string;
  ipAddress: string;
  userAgent: string;
  severity: "INFO" | "WARN" | "CRITICAL";
  detail: string;
}

export interface KycSubmission {
  id: string;
  userId: string;
  namaLengkap: string;
  nik: string;
  tanggalLahir: string;
  alamat: string;
  ktpUrl: string;
  selfieUrl: string;
  watermarkText: string;
  submittedAt: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  alasanPenolakan?: string;
}

export interface KydSubmission {
  id: string;
  userId: string;
  namaLengkap: string;
  nik: string;
  strNumber: string;
  sipNumber: string;
  spesialisasi: string;
  faskesNama: string;
  dokumenStrUrl: string;
  fotoProfilUrl: string;
  suratTugasUrl: string;
  watermarkText: string;
  submittedAt: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  alasanPenolakan?: string;
}

export interface TroubleTicket {
  id: string;
  pengirimId: string;
  pengirimNama: string;
  pengirimRole: string;
  kategori: "BUG" | "SYNC_FAIL" | "DATA_MISMATCH" | "OTHER";
  judul: string;
  deskripsi: string;
  faskesTerkait?: string;
  status: "OPEN" | "INVESTIGATING" | "RESOLVED";
  createdAt: string;
}
