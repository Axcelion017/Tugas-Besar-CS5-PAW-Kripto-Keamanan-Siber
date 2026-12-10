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
import { GET, POST } from "@/app/api/v1/faskes/route";

const ADMIN_USER_ID = "ADM-TEST-MOD09";
const ADMIN_SESSION_TOKEN = "test_admin_token_modul09_faskes_list_001";
const SEED_FASKES_ID = "FAS-TEST01";
const SEED_KODE_FASKES = "RS-TEST-MOD09-001";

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
      kodeFaskes: SEED_KODE_FASKES,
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

function makeAdminPostRequest(body: string) {
  return new NextRequest("http://localhost:3000/api/v1/faskes", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `resilio_session_token=${ADMIN_SESSION_TOKEN}`,
    },
    body,
  });
}

describe("API v1 Koleksi Faskes (/api/v1/faskes)", () => {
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

  it("GET /api/v1/faskes mengembalikan 200 dengan satu data faskes sintetis dan meta pagination sesuai OpenAPI", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/faskes");
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");

    const json = await res.json();
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data).toHaveLength(1);
    expect(json.data[0]).toMatchObject({
      id: SEED_FASKES_ID,
      kodeFaskes: SEED_KODE_FASKES,
      nama: "RS Uji Integrasi Modul 9",
      tipe: "RUMAH_SAKIT",
      kota: "Yogyakarta",
      status: "ACTIVE",
      doctors: [],
    });
    expect(json.meta).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
  });

  it.each([
    {
      label: "limit melebihi batas maksimum 50",
      query: "?limit=51",
      expectedField: "limit",
    },
    {
      label: "tipe di luar enum FaskesType",
      query: "?tipe=APOTEK",
      expectedField: "tipe",
    },
  ])("GET /api/v1/faskes mengembalikan 400 Problem Details saat query tidak valid ($label)", async ({ query, expectedField }) => {
    const req = new NextRequest(`http://localhost:3000/api/v1/faskes${query}`);
    const res = await GET(req);

    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");

    const problem = await res.json();
    expect(problem).toMatchObject({
      status: 400,
      title: "Bad Request",
      instance: "/api/v1/faskes",
    });
    expect(typeof problem.type).toBe("string");
    expect(typeof problem.detail).toBe("string");
    expect(problem.errors.some((e: { field: string }) => e.field === expectedField)).toBe(true);
  });

  it("POST /api/v1/faskes mengembalikan 201 dengan header Location dan memanggil revalidateTag('faskes', 'max')", async () => {
    const payload = {
      id: "FAS-TEST02",
      kodeFaskes: "KLN-TEST-MOD09-002",
      nama: "Klinik Pratama Uji Modul 9",
      tipe: "KLINIK_PRATAMA",
      alamat: "Jl. Kaliurang KM 6, Depok",
      kota: "Sleman",
      kontak: "0274-555002",
      spesialisasiList: ["Dokter Umum"],
      kategoriPenyakit: ["ISPA"],
    };

    const res = await POST(makeAdminPostRequest(JSON.stringify(payload)));

    expect(res.status).toBe(201);
    expect(res.headers.get("location")).toBe("/api/v1/faskes/FAS-TEST02");

    const json = await res.json();
    expect(json.data).toMatchObject({
      id: "FAS-TEST02",
      kodeFaskes: "KLN-TEST-MOD09-002",
      nama: "Klinik Pratama Uji Modul 9",
      tipe: "KLINIK_PRATAMA",
      status: "ACTIVE",
    });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("faskes", "max");
  });

  it.each([
    {
      label: "body JSON rusak",
      rawBody: '{"nama":"RS JSON Rusak"',
      expectedStatus: 400,
    },
    {
      label: "field wajib kosong",
      rawBody: JSON.stringify({
        kodeFaskes: "",
        nama: "",
        tipe: "RUMAH_SAKIT",
        alamat: "",
        kota: "",
        kontak: "",
      }),
      expectedStatus: 422,
    },
    {
      label: "nilai enum tipe di luar pilihan FaskesType",
      rawBody: JSON.stringify({
        kodeFaskes: "RS-ENUM-ERR",
        nama: "RS Enum Salah",
        tipe: "APOTEK",
        alamat: "Jl. Contoh Valid No. 1",
        kota: "Bandung",
        kontak: "022-7001234",
      }),
      expectedStatus: 422,
    },
  ])(
    "POST /api/v1/faskes mengembalikan $expectedStatus Problem Details untuk $label dan tidak memanggil revalidateTag",
    async ({ rawBody, expectedStatus }) => {
      const res = await POST(makeAdminPostRequest(rawBody));

      expect(res.status).toBe(expectedStatus);
      expect(res.headers.get("content-type")).toContain("application/problem+json");

      const problem = await res.json();
      expect(problem).toMatchObject({
        status: expectedStatus,
        instance: "/api/v1/faskes",
      });
      expect(typeof problem.type).toBe("string");
      expect(typeof problem.title).toBe("string");
      expect(typeof problem.detail).toBe("string");
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  );

  it("POST /api/v1/faskes mengembalikan 401 Problem Details tanpa cookie sesi admin", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/faskes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kodeFaskes: "RS-UNAUTH-01",
        nama: "RS Tanpa Login",
        tipe: "RUMAH_SAKIT",
        alamat: "Jl. Kesehatan No. 9",
        kota: "Bandung",
        kontak: "022-7009999",
      }),
    });

    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("POST /api/v1/faskes mengembalikan 409 Problem Details saat kodeFaskes duplikat", async () => {
    const res = await POST(
      makeAdminPostRequest(
        JSON.stringify({
          id: "FAS-DUP01",
          kodeFaskes: SEED_KODE_FASKES,
          nama: "RS Duplikat Kode",
          tipe: "RUMAH_SAKIT",
          alamat: "Jl. Duplikat No. 1",
          kota: "Yogyakarta",
          kontak: "0274-555999",
        })
      )
    );

    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const problem = await res.json();
    expect(problem.status).toBe(409);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
