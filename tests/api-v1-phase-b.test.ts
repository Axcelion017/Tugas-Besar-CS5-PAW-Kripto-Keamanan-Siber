import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import {
  AccountStatus,
  AuditAction,
  AuditSeverity,
  FaskesStatus,
  ImageType,
  ReferralStatus,
  ReferralUrgency,
  UserRole,
} from "@prisma/client";
import { encryptMedicalRecordPayload } from "@/features/medical-records/crypto-service";

const mockPrisma = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  faskes: {
    findUnique: vi.fn(),
  },
  doctor: {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
  },
  patient: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  medicalRecord: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  medicalImage: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  accessGrant: {
    create: vi.fn(),
  },
  appointment: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  referral: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  kycSubmission: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  kydSubmission: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  securityAuditLog: {
    count: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

const mockGetSession = vi.hoisted(() => vi.fn());
const mockSignInEmail = vi.hoisted(() => vi.fn());
const mockSignOut = vi.hoisted(() => vi.fn());
const mockAudit = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      signInEmail: mockSignInEmail,
      signOut: mockSignOut,
      getSession: vi.fn().mockResolvedValue(null),
    },
  },
}));
vi.mock("@/lib/auth/better-auth-session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/better-auth-session")>();
  return {
    ...actual,
    resolveBetterAuthSession: async () => {
      const s = await mockGetSession();
      if (!s) return null;
      const role =
        s.role === "doctor" || s.role === "nakes"
          ? "nakes"
          : s.role === "patient" || s.role === "pasien"
          ? "pasien"
          : s.role;
      return { session: s, role, token: "tok-phase-b", email: "user@jagamedis.test" };
    },
  };
});
vi.mock("@/features/auth/guard", () => ({
  getAuthenticatedSession: vi.fn().mockResolvedValue(null),
  recordSecurityAuditBestEffort: mockAudit,
}));
vi.mock("@/lib/utils/revalidate", () => ({
  safeRevalidate: vi.fn(),
}));

import { PROBLEM_CONTENT_TYPE } from "@/lib/api/problem";
import { clearAllRateLimits } from "@/lib/auth/rateLimit";
import {
  GET as getSessionV1,
  POST as postSessionV1,
  DELETE as deleteSessionV1,
} from "@/app/api/v1/auth/session/route";
import { GET as getFaskesDoctors } from "@/app/api/v1/faskes/[id]/doctors/route";
import { GET as getPatientMe, PATCH as patchPatientMe } from "@/app/api/v1/patients/me/route";
import { POST as postBreakGlass } from "@/app/api/v1/break-glass/route";
import { GET as getReferrals, POST as postReferral } from "@/app/api/v1/referrals/route";
import { GET as getReferralById, PATCH as patchReferralById } from "@/app/api/v1/referrals/[id]/route";
import {
  GET as getRecordAttachments,
  POST as postRecordAttachment,
} from "@/app/api/v1/medical-records/[id]/attachments/route";
import { GET as getAttachmentById } from "@/app/api/v1/attachments/[id]/route";
import {
  PUT as putMedicalRecord,
  DELETE as deleteMedicalRecord,
} from "@/app/api/v1/medical-records/[id]/route";
import { POST as postSyncOutboxV1 } from "@/app/api/v1/sync/outbox/route";
import { GET as getKycQueue } from "@/app/api/v1/verifications/kyc/route";
import { PATCH as patchKycDecision } from "@/app/api/v1/verifications/kyc/[id]/route";
import { GET as getKydQueue } from "@/app/api/v1/verifications/kyd/route";
import { PATCH as patchKydDecision } from "@/app/api/v1/verifications/kyd/[id]/route";
import { GET as getAuditLogs } from "@/app/api/v1/audit-logs/route";
import { GET as getOpenApiJson } from "@/app/api/v1/openapi.json/route";

const TEST_MASTER_KEY = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

function makeReq(
  path: string,
  options: { method?: string; body?: string; token?: string; ip?: string } = {}
): NextRequest {
  const headers = new Headers();
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.token) headers.set("cookie", `better-auth.session_token=${options.token}`);
  if (options.ip) headers.set("x-forwarded-for", options.ip);
  return new NextRequest(`http://localhost:3000${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body,
  });
}

describe("REST API v1 Phase B (B-01 s.d. B-10) — RFC 9457, RBAC & Anti-BOLA", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllRateLimits();
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: typeof mockPrisma) => unknown) =>
      fn(mockPrisma)
    );
  });

  it("B-01: /api/v1/auth/session menegakkan RFC 9457 401/200/429+Retry-After & DELETE logout", async () => {
    const unauth = await getSessionV1(makeReq("/api/v1/auth/session"));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);

    const passwordHash = await bcrypt.hash("patient123", 10);
    const budiUserRow = {
      id: "P-101",
      name: "Budi Santoso",
      username: "budi",
      email: "budi@example.test",
      passwordHash,
      role: UserRole.pasien,
      status: AccountStatus.VERIFIED,
      patient: {
        name: "Budi Santoso",
        nik: "3171012304800001",
        allergies: ["Penicillin"],
        bloodType: "O+",
        emergencyContactPhone: "081234567890",
        encryptionKeyHex: TEST_MASTER_KEY,
      },
      doctor: null,
      staffMember: null,
    };
    mockPrisma.user.findFirst.mockResolvedValue(budiUserRow);
    mockPrisma.user.findUnique.mockResolvedValue(budiUserRow);
    mockSignInEmail.mockImplementation(async ({ body }: { body: { password: string } }) => {
      if (body.password === "patient123") {
        return new Response(JSON.stringify({ token: "tok-budi-signed" }), {
          status: 200,
          headers: { "set-cookie": "better-auth.session_token=tok-budi-signed.sig; HttpOnly; Path=/" },
        });
      }
      return new Response(JSON.stringify({ message: "Invalid credentials" }), { status: 401 });
    });
    mockSignOut.mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "set-cookie": "better-auth.session_token=; Max-Age=0; Path=/" },
      })
    );

    const okLogin = await postSessionV1(
      makeReq("/api/v1/auth/session", {
        method: "POST",
        ip: "10.10.0.1",
        body: JSON.stringify({ identifier: "budi", password: "patient123" }),
      })
    );
    expect(okLogin.status).toBe(200);
    expect(mockSignInEmail).toHaveBeenCalledTimes(1);
    expect(okLogin.headers.get("set-cookie")).toContain("better-auth.session_token=");

    // 10 kegagalan lalu percobaan ke-11 -> 429 RFC 9457 + Retry-After
    for (let i = 0; i < 10; i++) {
      await postSessionV1(
        makeReq("/api/v1/auth/session", {
          method: "POST",
          ip: "10.10.0.2",
          body: JSON.stringify({ identifier: "budi", password: "wrongpassword" }),
        })
      );
    }
    const limited = await postSessionV1(
      makeReq("/api/v1/auth/session", {
        method: "POST",
        ip: "10.10.0.2",
        body: JSON.stringify({ identifier: "budi", password: "wrongpassword" }),
      })
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(limited.headers.get("Retry-After")).toBeTruthy();

    const logoutRes = await deleteSessionV1(
      makeReq("/api/v1/auth/session", { method: "DELETE", token: "tok-budi" })
    );
    expect(logoutRes.status).toBe(200);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("B-02: GET/PATCH /api/v1/patients/me membatasi hanya peran pasien & memvalidasi skema Zod", async () => {
    mockGetSession.mockResolvedValue({ id: "DOC-01", name: "dr. Andi", role: "nakes" });
    const forbidden = await getPatientMe(makeReq("/api/v1/patients/me", { token: "tok-doc" }));
    expect(forbidden.status).toBe(403);

    mockGetSession.mockResolvedValue({ id: "P-101", name: "Budi", role: "pasien" });
    mockPrisma.patient.findUnique.mockResolvedValue({
      id: "P-101",
      nik: "3171012304800001",
      name: "Budi Santoso",
      mrn: "MRN-001",
      birthDate: new Date("1980-04-23T00:00:00Z"),
      gender: "L",
      bloodType: "O+",
      allergies: ["Penicillin"],
      emergencyContactName: "Siti",
      emergencyContactRelation: "Istri",
      emergencyContactPhone: "081234567890",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      user: { username: "budi", email: "budi@example.test", status: AccountStatus.VERIFIED },
      _count: { familyMembers: 1 },
    });

    const okGet = await getPatientMe(makeReq("/api/v1/patients/me", { token: "tok-budi" }));
    expect(okGet.status).toBe(200);

    const invalidPatch = await patchPatientMe(
      makeReq("/api/v1/patients/me", {
        method: "PATCH",
        token: "tok-budi",
        body: JSON.stringify({ bloodType: "XYZ" }),
      })
    );
    expect(invalidPatch.status).toBe(422);
    expect(invalidPatch.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
  });

  it("B-03: POST /api/v1/break-glass menerbitkan izin darurat 12 jam + alarm SIEM CRITICAL", async () => {
    mockGetSession.mockResolvedValue({
      id: "DOC-01",
      name: "dr. Andi",
      role: "nakes",
      faskesId: "FAS-01",
    });
    mockPrisma.faskes.findUnique.mockResolvedValue({
      id: "FAS-01",
      nama: "RSUP Dr. Sardjito",
      status: FaskesStatus.ACTIVE,
    });
    mockPrisma.patient.findUnique.mockResolvedValue({
      id: "P-101",
      name: "Budi Santoso",
      mrn: "MRN-001",
    });
    mockPrisma.accessGrant.create.mockResolvedValue({
      id: "GRANT-BG-123456",
      patientId: "P-101",
      validUntil: new Date("2026-12-11T12:00:00Z"),
    });
    mockPrisma.securityAuditLog.create.mockResolvedValue({
      id: "LOG-BG-01",
      severity: AuditSeverity.CRITICAL,
    });

    const res = await postBreakGlass(
      makeReq("/api/v1/break-glass", {
        method: "POST",
        token: "tok-doc",
        body: JSON.stringify({
          patientId: "P-101",
          reason: "Pasien tidak sadarkan diri dengan syok anafilaktik di IGD.",
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toBe("/api/v1/access-grants/GRANT-BG-123456");
    const json = await res.json();
    expect(json.data.isBreakGlass).toBe(true);
    expect(json.data.severity).toBe("CRITICAL");
  });

  it("B-04: /api/v1/referrals & /referrals/[id] mengelola rujukan lintas faskes + Anti-BOLA", async () => {
    mockGetSession.mockResolvedValue({
      id: "DOC-01",
      name: "dr. Andi",
      role: "nakes",
      faskesId: "FAS-01",
    });
    mockPrisma.patient.findUnique.mockResolvedValue({ id: "P-101", name: "Budi" });
    mockPrisma.faskes.findUnique
      .mockResolvedValueOnce({ id: "FAS-01", nama: "RS A", status: FaskesStatus.ACTIVE })
      .mockResolvedValueOnce({ id: "FAS-02", nama: "RS B", status: FaskesStatus.ACTIVE });
    mockPrisma.accessGrant.create.mockResolvedValue({ id: "AG-REF-001" });
    mockPrisma.referral.create.mockResolvedValue({
      id: "REF-100001",
      patientId: "P-101",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      urgency: ReferralUrgency.MENDESAK,
      clinicalSummary: "Evaluasi kardiologi lanjutan untuk hipertensi refrakter.",
      status: ReferralStatus.ISSUED,
      validUntil: new Date("2027-01-10T00:00:00Z"),
      createdAt: new Date("2026-12-10T00:00:00Z"),
      updatedAt: new Date("2026-12-10T00:00:00Z"),
    });

    const createdRes = await postReferral(
      makeReq("/api/v1/referrals", {
        method: "POST",
        token: "tok-doc",
        body: JSON.stringify({
          patientId: "P-101",
          targetFaskesId: "FAS-02",
          targetSpecialty: "Spesialis Kardiologi",
          urgency: "MENDESAK",
          clinicalSummary: "Evaluasi kardiologi lanjutan untuk hipertensi refrakter.",
        }),
      })
    );
    expect(createdRes.status).toBe(201);
    expect(createdRes.headers.get("Location")).toBe("/api/v1/referrals/REF-100001");

    mockPrisma.referral.count.mockResolvedValue(1);
    mockPrisma.referral.findMany.mockResolvedValue([
      {
        id: "REF-100001",
        patientId: "P-101",
        status: ReferralStatus.ISSUED,
        validUntil: new Date("2027-01-10T00:00:00Z"),
        createdAt: new Date("2026-12-10T00:00:00Z"),
        updatedAt: new Date("2026-12-10T00:00:00Z"),
      },
    ]);
    const listRes = await getReferrals(makeReq("/api/v1/referrals?direction=outgoing", { token: "tok-doc" }));
    expect(listRes.status).toBe(200);

    // Anti-BOLA: pasien lain ditolak 403
    mockGetSession.mockResolvedValue({ id: "P-999", name: "Orang Lain", role: "pasien" });
    mockPrisma.referral.findUnique.mockResolvedValue({
      id: "REF-100001",
      patientId: "P-101",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      issuedByDoctorId: "DOC-01",
      status: ReferralStatus.ISSUED,
      validUntil: new Date("2027-01-10T00:00:00Z"),
      createdAt: new Date("2026-12-10T00:00:00Z"),
      updatedAt: new Date("2026-12-10T00:00:00Z"),
    });
    const bolaRes = await getReferralById(makeReq("/api/v1/referrals/REF-100001", { token: "tok-other" }), {
      params: Promise.resolve({ id: "REF-100001" }),
    });
    expect(bolaRes.status).toBe(403);

    // PATCH status ke ACCEPTED oleh staf -> 200
    mockGetSession.mockResolvedValue({ id: "STF-01", name: "Ns. Maya", role: "staf", faskesId: "FAS-02" });
    mockPrisma.referral.findUnique.mockResolvedValue({
      id: "REF-100001",
      patientId: "P-101",
      sourceFaskesId: "FAS-01",
      targetFaskesId: "FAS-02",
      targetSpecialty: "Spesialis Kardiologi",
      clinicalSummary: "Evaluasi kardiologi lanjutan",
      status: ReferralStatus.ISSUED,
      receivingAppointmentId: null,
      notes: null,
      targetFaskes: { doctors: [{ id: "DOC-02" }] },
    });
    mockPrisma.appointment.create.mockResolvedValue({ id: "APT-REF-001" });
    mockPrisma.referral.update.mockResolvedValue({
      id: "REF-100001",
      status: ReferralStatus.ACCEPTED,
      receivingAppointmentId: "APT-REF-001",
      validUntil: new Date("2027-01-10T00:00:00Z"),
      createdAt: new Date("2026-12-10T00:00:00Z"),
      updatedAt: new Date("2026-12-10T00:00:00Z"),
    });

    const patchRes = await patchReferralById(
      makeReq("/api/v1/referrals/REF-100001", {
        method: "PATCH",
        token: "tok-staf",
        body: JSON.stringify({ status: "ACCEPTED", createTriageAppointment: true }),
      }),
      { params: Promise.resolve({ id: "REF-100001" }) }
    );
    expect(patchRes.status).toBe(200);
  });

  it("B-05 & Immutability 405: Lampiran RME v1 (/medical-records/[id]/attachments & /attachments/[id]) + 405 PUT/DELETE RME", async () => {
    const put405 = await putMedicalRecord(makeReq("/api/v1/medical-records/REC-001", { method: "PUT" }));
    expect(put405.status).toBe(405);
    expect(put405.headers.get("Allow")).toBe("GET");
    expect(put405.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);

    const del405 = await deleteMedicalRecord(makeReq("/api/v1/medical-records/REC-001", { method: "DELETE" }));
    expect(del405.status).toBe(405);

    mockGetSession.mockResolvedValue({ id: "DOC-01", name: "dr. Andi", role: "nakes", faskesId: "FAS-01" });
    mockPrisma.faskes.findUnique.mockResolvedValue({ nama: "RS A", status: FaskesStatus.ACTIVE });
    mockPrisma.medicalRecord.findUnique.mockResolvedValue({
      id: "REC-001",
      patientId: "P-101",
      doctorId: "DOC-01",
      patient: { accessGrants: [], appointments: [] },
      medicalImages: [],
    });
    mockPrisma.medicalImage.create.mockResolvedValue({
      id: "IMG-123456",
      medicalRecordId: "REC-001",
      title: "Rontgen Thorax",
      type: ImageType.RONTGEN,
      mimeType: "image/jpeg",
      fileSizeBytes: BigInt(2048),
      createdAt: new Date("2026-12-10T00:00:00Z"),
    });

    const uploadRes = await postRecordAttachment(
      makeReq("/api/v1/medical-records/REC-001/attachments", {
        method: "POST",
        token: "tok-doc",
        body: JSON.stringify({
          title: "Rontgen Thorax",
          type: "RONTGEN",
          encryptedBlobHex: "ab".repeat(32),
          ivHex: "112233445566778899aabbcc",
          hmacDigest: "cd".repeat(32),
          mimeType: "image/jpeg",
          fileSizeBytes: 2048,
        }),
      }),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.headers.get("Location")).toBe("/api/v1/attachments/IMG-123456");

    const listAtt = await getRecordAttachments(
      makeReq("/api/v1/medical-records/REC-001/attachments", { token: "tok-doc" }),
      { params: Promise.resolve({ id: "REC-001" }) }
    );
    expect(listAtt.status).toBe(200);

    mockGetSession.mockResolvedValue({ id: "P-102", name: "Siti", role: "pasien" });
    mockPrisma.medicalImage.findUnique.mockResolvedValue({
      id: "IMG-123456",
      medicalRecordId: "REC-001",
      medicalRecord: { id: "REC-001", patientId: "P-101", doctorId: "DOC-01" },
    });
    const bolaAtt = await getAttachmentById(
      makeReq("/api/v1/attachments/IMG-123456", { token: "tok-p102" }),
      { params: Promise.resolve({ id: "IMG-123456" }) }
    );
    expect(bolaAtt.status).toBe(403);
    expect(bolaAtt.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
  });

  it("B-06: POST /api/v1/sync/outbox menegakkan RFC 9457 422 pada tamper HMAC dan 201 pada AEAD sah", async () => {
    mockGetSession.mockResolvedValue({ id: "DOC-01", name: "dr. Andi", role: "nakes", faskesId: "FAS-01" });
    mockPrisma.faskes.findUnique.mockResolvedValue({ id: "FAS-01", nama: "RS A", status: FaskesStatus.ACTIVE });
    mockPrisma.medicalRecord.findUnique.mockResolvedValue(null);
    mockPrisma.patient.findUnique.mockResolvedValue({
      id: "P-101",
      name: "Budi",
      encryptionKeyHex: TEST_MASTER_KEY,
    });

    const enc = await encryptMedicalRecordPayload(
      { subjective: "Uji sync outbox v1 RFC 9457.", assessment: { icd10: "I10", desc: "Hipertensi" } },
      TEST_MASTER_KEY,
      { patientId: "P-101", recordId: "REC-OUT-01", version: 1 }
    );

    const badSync = await postSyncOutboxV1(
      makeReq("/api/v1/sync/outbox", {
        method: "POST",
        token: "tok-doc",
        body: JSON.stringify({
          items: [
            {
              recordId: "REC-OUT-01",
              patientId: "P-101",
              primaryIcd10: "I10",
              diagnosisShort: "Hipertensi",
              encryptedPayload: enc.encryptedPayload,
              ivHex: enc.ivHex,
              hmacDigest: "0".repeat(64),
              version: 1,
            },
          ],
        }),
      })
    );
    expect(badSync.status).toBe(422);
    expect(badSync.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);

    mockPrisma.medicalRecord.create.mockResolvedValue({ id: "REC-OUT-01" });
    const okSync = await postSyncOutboxV1(
      makeReq("/api/v1/sync/outbox", {
        method: "POST",
        token: "tok-doc",
        body: JSON.stringify({
          items: [
            {
              recordId: "REC-OUT-01",
              patientId: "P-101",
              primaryIcd10: "I10",
              diagnosisShort: "Hipertensi",
              encryptedPayload: enc.encryptedPayload,
              ivHex: enc.ivHex,
              hmacDigest: enc.hmacDigest,
              version: 1,
            },
          ],
        }),
      })
    );
    expect(okSync.status).toBe(201);
  });

  it("B-07 & B-08: Antrean dan keputusan e-KYC & e-KYD mewajibkan alasan saat REJECTED (422)", async () => {
    mockGetSession.mockResolvedValue({ id: "ADM-01", name: "Admin", role: "admin" });
    mockPrisma.kycSubmission.count.mockResolvedValue(0);
    mockPrisma.kycSubmission.findMany.mockResolvedValue([]);
    mockPrisma.kydSubmission.count.mockResolvedValue(0);
    mockPrisma.kydSubmission.findMany.mockResolvedValue([]);

    expect((await getKycQueue(makeReq("/api/v1/verifications/kyc", { token: "tok-adm" }))).status).toBe(200);
    expect((await getKydQueue(makeReq("/api/v1/verifications/kyd", { token: "tok-adm" }))).status).toBe(200);

    // REJECTED tanpa alasanPenolakan -> 422 RFC 9457
    const missingReason = await patchKycDecision(
      makeReq("/api/v1/verifications/kyc/KYC-001", {
        method: "PATCH",
        token: "tok-adm",
        body: JSON.stringify({ status: "REJECTED" }),
      }),
      { params: Promise.resolve({ id: "KYC-001" }) }
    );
    expect(missingReason.status).toBe(422);
    expect(missingReason.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);

    mockPrisma.kydSubmission.findUnique.mockResolvedValue({
      id: "KYD-001",
      userId: "DOC-09",
      status: AccountStatus.PENDING,
      strNumber: "STR-09",
      sipNumber: "SIP-09",
    });
    mockPrisma.kydSubmission.update.mockResolvedValue({
      id: "KYD-001",
      userId: "DOC-09",
      strNumber: "STR-09",
      sipNumber: "SIP-09",
      status: AccountStatus.VERIFIED,
      alasanPenolakan: null,
      verifiedAt: new Date("2026-12-10T00:00:00Z"),
    });
    const okKyd = await patchKydDecision(
      makeReq("/api/v1/verifications/kyd/KYD-001", {
        method: "PATCH",
        token: "tok-adm",
        body: JSON.stringify({ status: "VERIFIED" }),
      }),
      { params: Promise.resolve({ id: "KYD-001" }) }
    );
    expect(okKyd.status).toBe(200);
  });

  it("B-09, B-10 & /faskes/[id]/doctors: Audit Logs Anti-BOLA + SHA-256 Digest, OpenAPI 3.1.0, & Daftar Dokter", async () => {
    // Anti-BOLA pasien mencoba mengintip audit log pasien lain -> 403
    mockGetSession.mockResolvedValue({ id: "P-101", name: "Budi", role: "pasien" });
    const bolaAudit = await getAuditLogs(
      makeReq("/api/v1/audit-logs?patientId=P-102", { token: "tok-budi" })
    );
    expect(bolaAudit.status).toBe(403);

    // Admin SIEM global -> 200 dengan integrityDigestSha256 (64 hex)
    mockGetSession.mockResolvedValue({ id: "ADM-01", name: "Admin", role: "admin" });
    mockPrisma.securityAuditLog.count.mockResolvedValue(1);
    mockPrisma.securityAuditLog.findMany.mockResolvedValue([
      {
        id: "LOG-1",
        actorId: "DOC-01",
        actorName: "dr. Andi",
        actorRole: UserRole.nakes,
        action: AuditAction.LOGIN,
        targetResource: "/login",
        ipAddress: "127.0.0.1",
        userAgent: "Vitest",
        severity: AuditSeverity.INFO,
        detail: "Login berhasil",
        timestamp: new Date("2026-12-10T00:00:00Z"),
      },
    ]);
    const adminAudit = await getAuditLogs(makeReq("/api/v1/audit-logs?severity=INFO", { token: "tok-adm" }));
    expect(adminAudit.status).toBe(200);
    const auditBody = await adminAudit.json();
    expect(auditBody.meta.integrityDigestSha256).toMatch(/^[0-9a-f]{64}$/);

    // B-10: GET /api/v1/openapi.json
    const openapiRes = await getOpenApiJson();
    expect(openapiRes.status).toBe(200);
    const spec = await openapiRes.json();
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/auth/session"]).toBeDefined();
    expect(spec.paths["/referrals"]).toBeDefined();
    expect(spec.paths["/break-glass"]).toBeDefined();
    expect(spec.paths["/audit-logs"]).toBeDefined();
    expect(spec.paths["/openapi.json"]).toBeDefined();

    // GET /api/v1/faskes/[id]/doctors
    mockPrisma.faskes.findUnique.mockResolvedValue({ id: "FAS-01", nama: "RSUP Dr. Sardjito" });
    mockPrisma.doctor.count.mockResolvedValue(1);
    mockPrisma.doctor.findMany.mockResolvedValue([
      {
        id: "DOC-01",
        faskesId: "FAS-01",
        name: "dr. Andi Pratama, Sp.PD",
        strNumber: "STR-1",
        sipNumber: "SIP-1",
        specialty: "Penyakit Dalam",
        kuotaHarian: 20,
        isActive: true,
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    ]);
    const docsRes = await getFaskesDoctors(makeReq("/api/v1/faskes/FAS-01/doctors?isActive=true"), {
      params: Promise.resolve({ id: "FAS-01" }),
    });
    expect(docsRes.status).toBe(200);
    const docsJson = await docsRes.json();
    expect(docsJson.data).toHaveLength(1);
    expect(docsJson.meta.total).toBe(1);
  });
});
