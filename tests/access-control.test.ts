import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  AppointmentStatus,
  AuditAction,
  FaskesStatus,
  FaskesType,
  FamilyRelation,
  GrantEntityType,
  ImageType,
} from "@prisma/client";
import type { UserSession } from "@/lib/auth/auth";

const mockPrisma = vi.hoisted(() => ({
  faskes: {
    create: vi.fn(),
    update: vi.fn(),
  },
  doctor: {
    findUnique: vi.fn(),
  },
  appointment: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  activeEncounter: {
    upsert: vi.fn(),
  },
  medicalRecord: {
    findUnique: vi.fn(),
  },
  medicalImage: {
    findUnique: vi.fn(),
  },
  accessGrant: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  familyMember: {
    findMany: vi.fn(),
  },
  securityAuditLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

const mockResolveSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth/better-auth-session", () => ({
  resolveBetterAuthSession: mockResolveSession,
}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));
vi.mock("@/lib/utils/revalidate", () => ({
  safeRevalidate: vi.fn(),
}));

import { normalizeRole } from "@/lib/auth/types";
import { proxy } from "@/proxy";
import { POST as createFaskes } from "@/app/api/v1/faskes/route";
import { PATCH as quarantineFaskes } from "@/app/api/v1/faskes/[id]/quarantine/route";
import { POST as checkInAppointment } from "@/app/api/v1/appointments/[id]/check-in/route";
import { POST as assignDpjp } from "@/app/api/v1/appointments/[id]/assign-dpjp/route";
import { POST as createMedicalRecord } from "@/app/api/v1/medical-records/route";
import { GET as getMedicalRecordById } from "@/app/api/v1/medical-records/[id]/route";
import { POST as revokeAccessGrant } from "@/app/api/v1/access-grants/[id]/revoke/route";
import { GET as getFamilyMembers } from "@/app/api/v1/patients/me/family-members/route";
import { GET as getAttachment } from "@/app/api/attachments/route";

const SESSIONS: Record<"pasien" | "staf" | "nakes" | "nakesLain" | "admin", UserSession> = {
  pasien: {
    id: "P-101",
    username: "budi",
    name: "Budi Santoso",
    role: "pasien",
    status: "VERIFIED",
  },
  staf: {
    id: "STF-01",
    username: "suster_maya",
    name: "Ns. Maya Kartika",
    role: "staf",
    faskesId: "FAS-01",
    status: "VERIFIED",
  },
  nakes: {
    id: "DOC-01",
    username: "dr_andi",
    name: "dr. Andi Pratama, Sp.PD",
    role: "nakes",
    faskesId: "FAS-01",
    status: "VERIFIED",
  },
  nakesLain: {
    id: "DOC-02",
    username: "doc-02",
    name: "dr. Citra Wijaya, Sp.B",
    role: "nakes",
    faskesId: "FAS-02",
    status: "VERIFIED",
  },
  admin: {
    id: "ADM-01",
    username: "admin",
    name: "Admin Regulator Kemenkes",
    role: "admin",
    status: "VERIFIED",
  },
};

function makeRequest(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (options.token) {
    headers.set("cookie", `better-auth.session_token=${options.token}`);
  }
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new NextRequest(`http://localhost:3000${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function setActiveSession(session: UserSession | null, token = "tok-valid-256bit-session-token") {
  mockResolveSession.mockResolvedValue(
    session
      ? {
          session,
          role: normalizeRole(session.role),
          token,
          email: `${session.username}@jagamedis.test`,
        }
      : null
  );
}

describe("JagaMedis RBAC, BOLA/IDOR, & Network Guard Access Control Tests (Sub-CPMK 3 KKS — 10 Positif vs 10 Negatif)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.securityAuditLog.create.mockResolvedValue({ id: "AUD-TEST" });
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: typeof mockPrisma) => unknown) =>
      fn(mockPrisma)
    );
  });

  // =========================================================================
  // BAGIAN A — 10 UJI AKSES POSITIF (AKSES SAH DIIZINKAN SESUAI PERAN)
  // =========================================================================

  test("P01. Positif [Network Boundary]: proxy.ts meneruskan permintaan /pasien/rekam-medis dengan cookie sesi sah", () => {
    const req = makeRequest("/pasien/rekam-medis", {
      token: "a1b2c3d4e5f678901234567890abcdef",
    });
    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  test("P02. Positif [Pasien]: Pasien P-101 diizinkan membaca berkas RME miliknya sendiri via GET /api/v1/medical-records/REC-001", async () => {
    setActiveSession(SESSIONS.pasien);
    mockPrisma.medicalRecord.findUnique.mockResolvedValue({
      id: "REC-001",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      appointmentId: "APT-01",
      parentRecordId: null,
      primaryIcd10: "I10",
      diagnosisShort: "Hipertensi Esensial",
      encryptedPayload: "deadbeef",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "a".repeat(64),
      version: 1,
      addendumReason: null,
      claimStatus: "DRAFT",
      isBreakGlass: false,
      createdAt: new Date("2026-11-26T08:00:00Z"),
      patient: {
        id: "P-101",
        name: "Budi Santoso",
        mrn: "MRN-101",
        bloodType: "O+",
        accessGrants: [],
        appointments: [],
      },
      doctor: { id: "DOC-01", name: "dr. Andi Pratama", specialty: "Penyakit Dalam", strNumber: "STR-01" },
      faskes: { id: "FAS-01", nama: "RSUP Dr. Sardjito", kota: "Yogyakarta" },
      childAddenda: [],
    });

    const res = await getMedicalRecordById(
      makeRequest("/api/v1/medical-records/REC-001", { token: "tok-pasien-101" }),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.encryptedPayload).toBe("deadbeef");
  });

  test("P03. Positif [Pasien]: Pasien P-101 diizinkan mengakses daftar tanggungan keluarganya via GET /api/v1/patients/me/family-members", async () => {
    setActiveSession(SESSIONS.pasien);
    mockPrisma.familyMember.findMany.mockResolvedValue([
      {
        id: "FAM-01",
        patientId: "P-101",
        name: "Siti Santoso",
        nik: "3171012304100002",
        relation: FamilyRelation.Anak,
        birthDate: new Date("2016-05-10"),
        createdAt: new Date("2026-11-26T08:00:00Z"),
      },
    ]);

    const res = await getFamilyMembers(
      makeRequest("/api/v1/patients/me/family-members", { token: "tok-pasien-101" })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data).toHaveLength(1);
    expect(json.data[0].patientId).toBe("P-101");
  });

  test("P04. Positif [Pasien]: Pasien P-101 diizinkan mencabut izin akses RME miliknya via POST /api/v1/access-grants/GRT-01/revoke", async () => {
    setActiveSession(SESSIONS.pasien);
    const now = new Date("2026-12-01T08:00:00Z");
    mockPrisma.accessGrant.findUnique.mockResolvedValue({
      id: "GRT-01",
      patientId: "P-101",
      entityId: "DOC-01",
      entityName: "dr. Andi Pratama, Sp.PD",
      entityType: GrantEntityType.DOKTER,
      scope: "READ_RME",
      validUntil: new Date("2026-12-31T08:00:00Z"),
      isRevoked: false,
      revokedAt: null,
      isBreakGlass: false,
      createdAt: now,
    });
    mockPrisma.accessGrant.update.mockResolvedValue({
      id: "GRT-01",
      patientId: "P-101",
      entityId: "DOC-01",
      entityName: "dr. Andi Pratama, Sp.PD",
      entityType: GrantEntityType.DOKTER,
      scope: "READ_RME",
      validUntil: new Date("2026-12-31T08:00:00Z"),
      isRevoked: true,
      revokedAt: now,
      isBreakGlass: false,
      createdAt: now,
    });

    const res = await revokeAccessGrant(
      makeRequest("/api/v1/access-grants/GRT-01/revoke", { method: "POST", token: "tok-pasien-101" }),
      { params: Promise.resolve({ id: "GRT-01" }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.isRevoked).toBe(true);
  });

  test("P05. Positif [Staf Nakes]: Staf STF-01 diizinkan memproses check-in pasien via POST /api/v1/appointments/APT-01/check-in", async () => {
    setActiveSession(SESSIONS.staf);
    const now = new Date("2026-12-01T08:30:00Z");
    mockPrisma.appointment.findUnique.mockResolvedValue({
      id: "APT-01",
      status: AppointmentStatus.PENDING_ARRIVAL,
      checkInTime: null,
    });
    mockPrisma.appointment.update.mockResolvedValue({
      id: "APT-01",
      status: AppointmentStatus.WAITING_TRIAGE,
      checkInTime: now,
    });

    const res = await checkInAppointment(
      makeRequest("/api/v1/appointments/APT-01/check-in", { method: "POST", token: "tok-staf-01" }),
      { params: Promise.resolve({ id: "APT-01" }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.status).toBe(AppointmentStatus.WAITING_TRIAGE);
  });

  test("P06. Positif [Staf Nakes]: Staf STF-01 diizinkan menugaskan DPJP dengan PIN 6-digit pasien yang cocok", async () => {
    setActiveSession(SESSIONS.staf);
    const expiresAt = new Date("2026-12-01T12:00:00Z");
    mockPrisma.appointment.findUnique.mockResolvedValue({
      id: "APT-01",
      patientId: "P-101",
      status: AppointmentStatus.WAITING_DOCTOR,
      consentPin: "884120",
    });
    mockPrisma.doctor.findUnique.mockResolvedValue({
      id: "DOC-01",
      name: "dr. Andi Pratama, Sp.PD",
    });
    mockPrisma.appointment.update.mockResolvedValue({
      id: "APT-01",
      dpjpId: "DOC-01",
      status: AppointmentStatus.IN_EXAMINATION,
    });
    mockPrisma.activeEncounter.upsert.mockResolvedValue({
      id: "ENC-T-01",
      expiresAt,
    });

    const res = await assignDpjp(
      makeRequest("/api/v1/appointments/APT-01/assign-dpjp", {
        method: "POST",
        token: "tok-staf-01",
        body: { doctorId: "DOC-01", consentPin: "884120" },
      }),
      { params: Promise.resolve({ id: "APT-01" }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.dpjpId).toBe("DOC-01");
  });

  test("P07. Positif [Dokter DPJP]: Dokter DOC-01 dengan izin consent aktif diizinkan membaca RME pasien P-101", async () => {
    setActiveSession(SESSIONS.nakes);
    mockPrisma.medicalRecord.findUnique.mockResolvedValue({
      id: "REC-001",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      appointmentId: "APT-01",
      parentRecordId: null,
      primaryIcd10: "I10",
      diagnosisShort: "Hipertensi Esensial",
      encryptedPayload: "cafebabe",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "b".repeat(64),
      version: 1,
      addendumReason: null,
      claimStatus: "DRAFT",
      isBreakGlass: false,
      createdAt: new Date("2026-11-26T08:00:00Z"),
      patient: {
        id: "P-101",
        name: "Budi Santoso",
        mrn: "MRN-101",
        bloodType: "O+",
        accessGrants: [
          {
            entityId: "DOC-01",
            isRevoked: false,
            validUntil: new Date(Date.now() + 3600_000),
          },
        ],
        appointments: [],
      },
      doctor: { id: "DOC-01", name: "dr. Andi Pratama", specialty: "Penyakit Dalam", strNumber: "STR-01" },
      faskes: { id: "FAS-01", nama: "RSUP Dr. Sardjito", kota: "Yogyakarta" },
      childAddenda: [],
    });

    const res = await getMedicalRecordById(
      makeRequest("/api/v1/medical-records/REC-001", { token: "tok-doc-01" }),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    expect(res.status).toBe(200);
  });

  test("P08. Positif [Dokter DPJP]: Dokter DOC-01 diizinkan mengunduh citra medis terenkripsi via GET /api/attachments?id=IMG-01", async () => {
    setActiveSession(SESSIONS.nakes);
    mockPrisma.medicalImage.findUnique.mockResolvedValue({
      id: "IMG-01",
      medicalRecordId: "REC-001",
      title: "Rontgen Thorax PA",
      type: ImageType.RONTGEN,
      mimeType: "image/png",
      encryptedBlobHex: "aabbccdd",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "c".repeat(64),
      binaryHmac: "d".repeat(64),
      fileSizeBytes: BigInt(102400),
      notes: "Cor pulmo dalam batas normal",
      createdAt: new Date("2026-11-26T08:00:00Z"),
      medicalRecord: { id: "REC-001", patientId: "P-101", doctorId: "DOC-01" },
    });

    const res = await getAttachment(
      makeRequest("/api/attachments?id=IMG-01", { token: "tok-doc-01" })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.id).toBe("IMG-01");
  });

  test("P09. Positif [Admin Regulator]: Admin ADM-01 diizinkan mendaftarkan faskes baru via POST /api/v1/faskes", async () => {
    setActiveSession(SESSIONS.admin);
    mockPrisma.faskes.create.mockResolvedValue({
      id: "FAS-99",
      kodeFaskes: "RS-YOG-099",
      nama: "RSUD Sleman Uji",
      tipe: FaskesType.RUMAH_SAKIT,
      alamat: "Jl. Bhayangkara No. 48, Sleman",
      kota: "Sleman",
      kontak: "0274-868437",
      spesialisasiList: ["Penyakit Dalam"],
      kategoriPenyakit: ["Hipertensi"],
      status: FaskesStatus.ACTIVE,
      createdAt: new Date("2026-12-01T09:00:00Z"),
    });

    const res = await createFaskes(
      makeRequest("/api/v1/faskes", {
        method: "POST",
        token: "tok-admin-01",
        body: {
          id: "FAS-99",
          kodeFaskes: "RS-YOG-099",
          nama: "RSUD Sleman Uji",
          tipe: "RUMAH_SAKIT",
          alamat: "Jl. Bhayangkara No. 48, Sleman",
          kota: "Sleman",
          kontak: "0274-868437",
          spesialisasiList: ["Penyakit Dalam"],
          kategoriPenyakit: ["Hipertensi"],
        },
      })
    );
    expect(res.status).toBe(201);
  });

  test("P10. Positif [Admin Regulator]: Admin ADM-01 diizinkan mengaktifkan Ransomware Kill-Switch via PATCH /api/v1/faskes/FAS-01/quarantine", async () => {
    setActiveSession(SESSIONS.admin);
    mockPrisma.faskes.update.mockResolvedValue({
      id: "FAS-01",
      nama: "RSUP Dr. Sardjito",
      status: FaskesStatus.QUARANTINED,
    });

    const res = await quarantineFaskes(
      makeRequest("/api/v1/faskes/FAS-01/quarantine", {
        method: "PATCH",
        token: "tok-admin-01",
        body: { status: "QUARANTINED", reason: "Indikasi anomali sinkronisasi ransomware" },
      }),
      { params: Promise.resolve({ id: "FAS-01" }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.status).toBe(FaskesStatus.QUARANTINED);
  });

  // =========================================================================
  // BAGIAN B — 10 UJI AKSES NEGATIF (AKSES TIDAK SAH TERTOLAK KERAS / FAIL-CLOSED)
  // =========================================================================

  test("N01. Negatif [Tanpa Sesi]: proxy.ts menolak akses /admin/siem-monitor tanpa cookie sesi (307 Redirect ke /login)", () => {
    const req = makeRequest("/admin/siem-monitor");
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login?from=%2Fadmin%2Fsiem-monitor");
  });

  test("N02. Negatif [Tanpa Sesi]: GET /api/v1/medical-records/REC-001 tanpa sesi ditolak 401 Unauthorized (RFC 9457)", async () => {
    setActiveSession(null);
    const res = await getMedicalRecordById(
      makeRequest("/api/v1/medical-records/REC-001"),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  test("N03. Negatif [Pasien — BFLA]: Pasien P-101 dilarang mengaktifkan Kill-Switch faskes (403 Forbidden + Log IDOR_BLOCKED)", async () => {
    setActiveSession(SESSIONS.pasien);
    const res = await quarantineFaskes(
      makeRequest("/api/v1/faskes/FAS-01/quarantine", {
        method: "PATCH",
        token: "tok-pasien-101",
        body: { status: "QUARANTINED" },
      }),
      { params: Promise.resolve({ id: "FAS-01" }) }
    );
    expect(res.status).toBe(403);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: AuditAction.IDOR_BLOCKED }),
      })
    );
  });

  test("N04. Negatif [Pasien — BOLA RME]: Pasien P-101 dilarang membaca berkas RME milik pasien lain P-102 (403 Forbidden + Log IDOR_BLOCKED)", async () => {
    setActiveSession(SESSIONS.pasien);
    mockPrisma.medicalRecord.findUnique.mockResolvedValue({
      id: "REC-999",
      patientId: "P-102",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      appointmentId: null,
      parentRecordId: null,
      primaryIcd10: "E11.9",
      diagnosisShort: "Diabetes Melitus Tipe 2",
      encryptedPayload: "secretcipher",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "e".repeat(64),
      version: 1,
      addendumReason: null,
      claimStatus: "DRAFT",
      isBreakGlass: false,
      createdAt: new Date("2026-11-26T08:00:00Z"),
      patient: { id: "P-102", name: "Siti Rahma", mrn: "MRN-102", bloodType: "A+", accessGrants: [], appointments: [] },
      doctor: { id: "DOC-01", name: "dr. Andi Pratama", specialty: "Penyakit Dalam", strNumber: "STR-01" },
      faskes: { id: "FAS-01", nama: "RSUP Dr. Sardjito", kota: "Yogyakarta" },
      childAddenda: [],
    });

    const res = await getMedicalRecordById(
      makeRequest("/api/v1/medical-records/REC-999", { token: "tok-pasien-101" }),
      { params: Promise.resolve({ id: "REC-999" }) }
    );
    expect(res.status).toBe(403);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: AuditAction.IDOR_BLOCKED }),
      })
    );
  });

  test("N05. Negatif [Pasien — BOLA Citra]: Pasien P-101 dilarang mengunduh lampiran citra milik pasien lain P-102 (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.pasien);
    mockPrisma.medicalImage.findUnique.mockResolvedValue({
      id: "IMG-999",
      medicalRecordId: "REC-999",
      title: "USG Abdomen P-102",
      type: ImageType.USG,
      mimeType: "image/png",
      encryptedBlobHex: "ffeeddcc",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "f".repeat(64),
      binaryHmac: null,
      fileSizeBytes: BigInt(51200),
      notes: null,
      createdAt: new Date("2026-11-26T08:00:00Z"),
      medicalRecord: { id: "REC-999", patientId: "P-102", doctorId: "DOC-01" },
    });

    const res = await getAttachment(
      makeRequest("/api/attachments?id=IMG-999", { token: "tok-pasien-101" })
    );
    expect(res.status).toBe(403);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: AuditAction.IDOR_BLOCKED }),
      })
    );
  });

  test("N06. Negatif [Pasien — BOLA Consent]: Pasien P-101 dilarang mencabut izin akses GRT-999 milik pasien P-102 (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.pasien);
    mockPrisma.accessGrant.findUnique.mockResolvedValue({
      id: "GRT-999",
      patientId: "P-102",
      entityId: "DOC-01",
      entityName: "dr. Andi Pratama",
      entityType: GrantEntityType.DOKTER,
      scope: "READ_RME",
      validUntil: new Date("2026-12-31T08:00:00Z"),
      isRevoked: false,
      revokedAt: null,
      isBreakGlass: false,
      createdAt: new Date("2026-11-26T08:00:00Z"),
    });

    const res = await revokeAccessGrant(
      makeRequest("/api/v1/access-grants/GRT-999/revoke", { method: "POST", token: "tok-pasien-101" }),
      { params: Promise.resolve({ id: "GRT-999" }) }
    );
    expect(res.status).toBe(403);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: AuditAction.IDOR_BLOCKED }),
      })
    );
  });

  test("N07. Negatif [Dokter Non-DPJP — BOLA]: Dokter DOC-02 tanpa consent/encounter aktif dilarang membaca RME P-101 (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.nakesLain);
    mockPrisma.medicalRecord.findUnique.mockResolvedValue({
      id: "REC-001",
      patientId: "P-101",
      doctorId: "DOC-01",
      faskesId: "FAS-01",
      appointmentId: "APT-01",
      parentRecordId: null,
      primaryIcd10: "I10",
      diagnosisShort: "Hipertensi Esensial",
      encryptedPayload: "deadbeef",
      ivHex: "11223344556677889900aabb",
      hmacDigest: "a".repeat(64),
      version: 1,
      addendumReason: null,
      claimStatus: "DRAFT",
      isBreakGlass: false,
      createdAt: new Date("2026-11-26T08:00:00Z"),
      patient: {
        id: "P-101",
        name: "Budi Santoso",
        mrn: "MRN-101",
        bloodType: "O+",
        accessGrants: [],
        appointments: [],
      },
      doctor: { id: "DOC-01", name: "dr. Andi Pratama", specialty: "Penyakit Dalam", strNumber: "STR-01" },
      faskes: { id: "FAS-01", nama: "RSUP Dr. Sardjito", kota: "Yogyakarta" },
      childAddenda: [],
    });

    const res = await getMedicalRecordById(
      makeRequest("/api/v1/medical-records/REC-001", { token: "tok-doc-02" }),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    expect(res.status).toBe(403);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: AuditAction.IDOR_BLOCKED }),
      })
    );
  });

  test("N08. Negatif [Dokter — BFLA]: Dokter DOC-01 dilarang mengaktifkan Kill-Switch faskes milik Admin (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.nakes);
    const res = await quarantineFaskes(
      makeRequest("/api/v1/faskes/FAS-01/quarantine", {
        method: "PATCH",
        token: "tok-doc-01",
        body: { status: "QUARANTINED" },
      }),
      { params: Promise.resolve({ id: "FAS-01" }) }
    );
    expect(res.status).toBe(403);
  });

  test("N09. Negatif [Staf Nakes — BFLA Klinis]: Staf STF-01 dilarang menulis rekam medis SOAP via POST /api/v1/medical-records (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.staf);
    const res = await createMedicalRecord(
      makeRequest("/api/v1/medical-records", {
        method: "POST",
        token: "tok-staf-01",
        body: { patientId: "P-101", primaryIcd10: "I10" },
      })
    );
    expect(res.status).toBe(403);
  });

  test("N10. Negatif [Staf Nakes — Anti-Bypass PIN]: Staf STF-01 ditolak menugaskan DPJP jika PIN 6-digit pasien tidak cocok (403 Forbidden)", async () => {
    setActiveSession(SESSIONS.staf);
    mockPrisma.appointment.findUnique.mockResolvedValue({
      id: "APT-01",
      patientId: "P-101",
      status: AppointmentStatus.WAITING_DOCTOR,
      consentPin: "884120",
    });
    mockPrisma.doctor.findUnique.mockResolvedValue({
      id: "DOC-01",
      name: "dr. Andi Pratama, Sp.PD",
    });

    const res = await assignDpjp(
      makeRequest("/api/v1/appointments/APT-01/assign-dpjp", {
        method: "POST",
        token: "tok-staf-01",
        body: { doctorId: "DOC-01", consentPin: "000000" },
      }),
      { params: Promise.resolve({ id: "APT-01" }) }
    );
    expect(res.status).toBe(403);
  });
});
