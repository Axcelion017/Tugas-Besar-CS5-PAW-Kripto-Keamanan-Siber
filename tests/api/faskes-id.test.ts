import { execFileSync } from "node:child_process";
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { NextRequest } from "next/server";
import { AccountStatus, FaskesStatus, FaskesType, UserRole } from "@prisma/client";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { SERVER_ACTIVE_SESSIONS } from "@/lib/auth/sessionStore";
import { GET, PATCH, DELETE } from "@/app/api/v1/faskes/[id]/route";

const ADMIN_USER_ID = "ADM-TEST-MOD09";
const ADMIN_SESSION_TOKEN = "test_admin_token_modul09_faskes_id_001";
const SEED_FASKES_ID = "FAS-TEST01";
const MISSING_FASKES_ID = "FAS-999999";

function assertTestDatabase() {
  if (!process.env.DATABASE_URL?.includes("produk_test")) {
    throw new Error(
      `SAFETY ABORT: Uji integrasi wajib memakai produk_test, bukan ${process.env.DATABASE_URL}`
    );
  }
}

async function resetProdukTestFaskes() {
  assertTestDatabase();
  SERVER_ACTIVE_SESSIONS.clear();

  await prisma.medicalImage.deleteMany();
  await prisma.medicalRecord.deleteMany();
  await prisma.referral.deleteMany();
  await prisma.activeEncounter.deleteMany();
  await prisma.triageAssessment.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.accessGrant.deleteMany();
  await prisma.familyMember.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.staffMember.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.troubleTicket.deleteMany();
  await prisma.securityAuditLog.deleteMany();
  await prisma.kycSubmission.deleteMany();
  await prisma.kydSubmission.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.faskes.deleteMany();

  await prisma.user.create({
    data: {
      id: ADMIN_USER_ID,
      username: "admin_uji_mod09",
      email: "admin.mod09@jagamedis.test",
      passwordHash: "$2b$10$syntheticHashForModul09TestingOnly00000000000000000000",
      role: UserRole.admin,
      status: AccountStatus.VERIFIED,
    },
  });

  await prisma.session.create({
    data: {
      token: ADMIN_SESSION_TOKEN,
      userId: ADMIN_USER_ID,
      role: UserRole.admin,
      payload: {
        id: ADMIN_USER_ID,
        name: "Admin Uji Modul 9",
        username: "admin_uji_mod09",
        role: "admin",
        status: "VERIFIED",
        allergies: [],
      },
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      isRevoked: false,
    },
  });

  await prisma.faskes.create({
    data: {
      id: SEED_FASKES_ID,
      kodeFaskes: "RS-TEST-MOD09-001",
      nama: "RS Uji Integrasi Modul 9",
      tipe: FaskesType.RUMAH_SAKIT,
      alamat: "Jl. Persatuan No. 10, Sleman",
      kota: "Yogyakarta",
      kontak: "0274-555001",
      spesialisasiList: ["Penyakit Dalam", "Umum"],
      kategoriPenyakit: ["Hipertensi", "ISPA"],
      status: FaskesStatus.ACTIVE,
    },
  });
}

function makeCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API v1 Detail & Mutasi Faskes (/api/v1/faskes/[id])", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await resetProdukTestFaskes();
  });

  afterAll(async () => {
    assertTestDatabase();
    execFileSync("npx", ["tsx", "prisma/seed.ts"], {
      env: process.env,
      stdio: "ignore",
    });
    await prisma.$disconnect();
  }, 30_000);

  it("GET /api/v1/faskes/[id] mengembalikan 200 dengan detail FaskesWithDoctors", async () => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes/${SEED_FASKES_ID}`);
    const res = await GET(req, makeCtx(SEED_FASKES_ID));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toMatchObject({
      id: SEED_FASKES_ID,
      kodeFaskes: "RS-TEST-MOD09-001",
      nama: "RS Uji Integrasi Modul 9",
      tipe: "RUMAH_SAKIT",
      doctors: [],
    });
  });

  it("GET /api/v1/faskes/[id] mengembalikan 400 Problem Details untuk format path ID tidak valid", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/faskes/x");
    const res = await GET(req, makeCtx("x"));

    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem).toMatchObject({
      status: 400,
      instance: "/api/v1/faskes/x",
    });
  });

  it("GET /api/v1/faskes/[id] mengembalikan 404 Problem Details untuk ID yang tidak ada", async () => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes/${MISSING_FASKES_ID}`);
    const res = await GET(req, makeCtx(MISSING_FASKES_ID));

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem).toMatchObject({
      status: 404,
      instance: `/api/v1/faskes/${MISSING_FASKES_ID}`,
    });
  });

  it("PATCH /api/v1/faskes/[id] mengembalikan 200, memperbarui field parsial, dan memanggil revalidateTag('faskes', 'max')", async () => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes/${SEED_FASKES_ID}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
      },
      body: JSON.stringify({
        nama: "RS Uji Integrasi Modul 9 (Revisi)",
        kontak: "0274-555999",
      }),
    });

    const res = await PATCH(req, makeCtx(SEED_FASKES_ID));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toMatchObject({
      id: SEED_FASKES_ID,
      nama: "RS Uji Integrasi Modul 9 (Revisi)",
      kontak: "0274-555999",
      spesialisasiList: ["Penyakit Dalam", "Umum"],
    });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("faskes", "max");
  });

  it("PATCH /api/v1/faskes/[id] mengembalikan 422 Problem Details untuk body kosong {} dan tidak memanggil revalidateTag", async () => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes/${SEED_FASKES_ID}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
      },
      body: JSON.stringify({}),
    });

    const res = await PATCH(req, makeCtx(SEED_FASKES_ID));

    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem.status).toBe(422);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("PATCH /api/v1/faskes/[id] mengembalikan 404 Problem Details untuk ID tidak ditemukan", async () => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes/${MISSING_FASKES_ID}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
      },
      body: JSON.stringify({ kontak: "0274-555888" }),
    });

    const res = await PATCH(req, makeCtx(MISSING_FASKES_ID));

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE /api/v1/faskes/[id] mengembalikan 204, memanggil revalidateTag('faskes', 'max'), lalu GET berikutnya 404", async () => {
    const delReq = new NextRequest(`http://localhost:3000/api/v1/faskes/${SEED_FASKES_ID}`, {
      method: "DELETE",
      headers: {
        cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
      },
    });

    const delRes = await DELETE(delReq, makeCtx(SEED_FASKES_ID));
    expect(delRes.status).toBe(204);
    expect(await delRes.text()).toBe("");
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("faskes", "max");

    const getReq = new NextRequest(`http://localhost:3000/api/v1/faskes/${SEED_FASKES_ID}`);
    const getRes = await GET(getReq, makeCtx(SEED_FASKES_ID));
    expect(getRes.status).toBe(404);
    expect(getRes.headers.get("content-type")).toContain("application/problem+json");
  });

  it("DELETE /api/v1/faskes/[id] mengembalikan 404 Problem Details untuk ID yang tidak ada", async () => {
    const delReq = new NextRequest(`http://localhost:3000/api/v1/faskes/${MISSING_FASKES_ID}`, {
      method: "DELETE",
      headers: {
        cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
      },
    });

    const delRes = await DELETE(delReq, makeCtx(MISSING_FASKES_ID));
    expect(delRes.status).toBe(404);
    expect(delRes.headers.get("content-type")).toContain("application/problem+json");
    const problem = await delRes.json();
    expect(problem.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
