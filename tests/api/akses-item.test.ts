import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

import { prisma } from "@/lib/db/prisma";
import { ambilSesi, type SesiPengguna } from "@/lib/dal";
import { DELETE as deleteItem } from "@/app/api/v1/items/[id]/route";
import { GET as getPengguna } from "@/app/api/v1/pengguna/route";
import { A, B, ADMIN, ITEM_A_ID, buatDataUji } from "../data-uji";

const mockAmbilSesi = vi.mocked(ambilSesi);

describe("Matriks Akses API v1 — /api/v1/items/[id] & /api/v1/pengguna (Modul 10)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await buatDataUji();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each<{
    skenario: string;
    sesi: SesiPengguna | null;
    statusDiharapkan: number;
    sisaBaris: number;
  }>([
    {
      skenario: "tanpa sesi ditolak 401 Unauthorized",
      sesi: null,
      statusDiharapkan: 401,
      sisaBaris: 1,
    },
    {
      skenario: "pengguna lain B (IDOR) ditolak 404 Not Found",
      sesi: B,
      statusDiharapkan: 404,
      sisaBaris: 1,
    },
    {
      skenario: "pemilik A diizinkan menghapus item miliknya (204)",
      sesi: A,
      statusDiharapkan: 204,
      sisaBaris: 0,
    },
    {
      skenario: "ADMIN diizinkan menghapus item siapa pun (204)",
      sesi: ADMIN,
      statusDiharapkan: 204,
      sisaBaris: 0,
    },
  ])(
    "DELETE /api/v1/items/[id] — $skenario",
    async ({ sesi, statusDiharapkan, sisaBaris }) => {
      mockAmbilSesi.mockResolvedValue(sesi);

      const req = new NextRequest(`http://localhost:3000/api/v1/items/${ITEM_A_ID}`, {
        method: "DELETE",
      });
      const res = await deleteItem(req, {
        params: Promise.resolve({ id: ITEM_A_ID }),
      });

      expect(res.status).toBe(statusDiharapkan);

      if (statusDiharapkan >= 400) {
        expect(res.headers.get("content-type")).toContain("application/problem+json");
      }

      const jumlahTersisa = await prisma.faskes.count({
        where: { id: ITEM_A_ID },
      });
      expect(jumlahTersisa).toBe(sisaBaris);
    }
  );

  it.each<{
    skenario: string;
    sesi: SesiPengguna | null;
    statusDiharapkan: number;
  }>([
    {
      skenario: "tanpa sesi ditolak 401 Unauthorized",
      sesi: null,
      statusDiharapkan: 401,
    },
    {
      skenario: "PENGGUNA A ditolak 403 Forbidden",
      sesi: A,
      statusDiharapkan: 403,
    },
    {
      skenario: "ADMIN diizinkan 200 OK dengan DTO minimal",
      sesi: ADMIN,
      statusDiharapkan: 200,
    },
  ])(
    "GET /api/v1/pengguna — $skenario",
    async ({ sesi, statusDiharapkan }) => {
      mockAmbilSesi.mockResolvedValue(sesi);

      const req = new NextRequest("http://localhost:3000/api/v1/pengguna", {
        method: "GET",
      });
      const res = await getPengguna(req);

      expect(res.status).toBe(statusDiharapkan);

      if (statusDiharapkan === 200) {
        const body = (await res.json()) as {
          data: Array<Record<string, unknown>>;
        };
        expect(Array.isArray(body.data)).toBe(true);
        expect(body.data.length).toBeGreaterThanOrEqual(3);
        for (const row of body.data) {
          expect(Object.keys(row).sort()).toEqual(["email", "id", "name", "role"]);
        }
      } else {
        expect(res.headers.get("content-type")).toContain("application/problem+json");
      }
    }
  );
});
