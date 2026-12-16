import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    faskes: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));
vi.mock("@/lib/audit-log", () => ({
  catatKejadian: vi.fn(),
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/db/prisma";
import { catatKejadian } from "@/lib/audit-log";
import { PATCH } from "@/app/api/v1/items/[id]/route";

const mockAmbilSesi = vi.mocked(ambilSesi);
const mockUpdateMany = vi.mocked(prisma.faskes.updateMany);
const mockFindUnique = vi.mocked(prisma.faskes.findUnique);
const mockCatatKejadian = vi.mocked(catatKejadian);

function buatPatchRequest(id: string, body: Record<string, unknown>) {
  return new NextRequest(`http://localhost:3000/api/v1/items/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Regresi Anti-IDOR PATCH /api/v1/items/[id] (OWASP A01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak permintaan tanpa sesi dengan status 401 dan tidak menyentuh database", async () => {
    mockAmbilSesi.mockResolvedValue(null);

    const res = await PATCH(buatPatchRequest("FAS-MOD11-ANI-1", { nama: "Diubah Tamu" }), {
      params: Promise.resolve({ id: "FAS-MOD11-ANI-1" }),
    });

    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("menolak PENGGUNA Budi mengubah item milik Ani dengan 404, memfilter pemilikId u-budi, dan mencatat audit akses_ditolak", async () => {
    mockAmbilSesi.mockResolvedValue({
      id: "u-budi",
      name: "Budi",
      email: "budi@contoh.test",
      peran: "PENGGUNA",
      hisRole: "pasien",
    });
    mockUpdateMany.mockResolvedValue({ count: 0 });

    const res = await PATCH(
      buatPatchRequest("FAS-MOD11-ANI-1", { nama: "Percobaan IDOR Budi" }),
      {
        params: Promise.resolve({ id: "FAS-MOD11-ANI-1" }),
      }
    );

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(mockUpdateMany).toHaveBeenCalledTimes(1);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: {
        id: "FAS-MOD11-ANI-1",
        pemilikId: "u-budi",
      },
      data: {
        nama: "Percobaan IDOR Budi",
      },
    });
    expect(mockCatatKejadian).toHaveBeenCalledWith("akses_ditolak", {
      userId: "u-budi",
      itemId: "FAS-MOD11-ANI-1",
      rute: "PATCH /api/v1/items/[id]",
    });
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("mengizinkan ADMIN mengubah item milik Ani dengan 200 dan memanggil updateMany tanpa pembatasan pemilikId", async () => {
    mockAmbilSesi.mockResolvedValue({
      id: "u-admin",
      name: "Admin",
      email: "admin@contoh.test",
      peran: "ADMIN",
      hisRole: "admin",
    });
    mockUpdateMany.mockResolvedValue({ count: 1 });
    mockFindUnique.mockResolvedValue({
      id: "FAS-MOD11-ANI-1",
      kodeFaskes: "FK-MOD11-ANI-01",
      nama: "Diperbarui oleh Admin",
      tipe: "KLINIK_PRATAMA",
      alamat: "Jl. Praktikum Keamanan No. 11A, Bandung",
      kota: "Bandung",
      kontak: "022-7701101",
      status: "ACTIVE",
      pemilikId: "u-ani",
      createdAt: new Date("2026-12-15T08:44:30.201Z"),
    } as never);

    const res = await PATCH(
      buatPatchRequest("FAS-MOD11-ANI-1", { nama: "Diperbarui oleh Admin" }),
      {
        params: Promise.resolve({ id: "FAS-MOD11-ANI-1" }),
      }
    );

    expect(res.status).toBe(200);
    expect(mockUpdateMany).toHaveBeenCalledTimes(1);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: {
        id: "FAS-MOD11-ANI-1",
      },
      data: {
        nama: "Diperbarui oleh Admin",
      },
    });
    const callArg = mockUpdateMany.mock.calls[0]?.[0];
    expect(callArg?.where).not.toHaveProperty("pemilikId");
    expect(mockCatatKejadian).not.toHaveBeenCalled();

    const json = (await res.json()) as { data: { id: string; nama: string } };
    expect(json.data.id).toBe("FAS-MOD11-ANI-1");
    expect(json.data.nama).toBe("Diperbarui oleh Admin");
  });

  it("mengembalikan 422 bila parameter id tidak valid atau body mengandung properti liar (z.strictObject)", async () => {
    mockAmbilSesi.mockResolvedValue({
      id: "u-budi",
      name: "Budi",
      email: "budi@contoh.test",
      peran: "PENGGUNA",
      hisRole: "pasien",
    });

    const resInvalidId = await PATCH(buatPatchRequest("-1", { nama: "Klinik Valid" }), {
      params: Promise.resolve({ id: "-1" }),
    });
    expect(resInvalidId.status).toBe(422);

    const resMassAssignment = await PATCH(
      buatPatchRequest("FAS-MOD11-ANI-1", {
        nama: "Klinik Valid",
        pemilikId: "u-budi",
      }),
      {
        params: Promise.resolve({ id: "FAS-MOD11-ANI-1" }),
      }
    );
    expect(resMassAssignment.status).toBe(422);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });
});
