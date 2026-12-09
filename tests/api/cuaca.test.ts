import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/eksternal/cuaca", () => ({
  ambilCuaca: vi.fn(),
}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { GET } from "@/app/api/v1/cuaca/route";

describe("API v1 Cuaca (/api/v1/cuaca)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/v1/cuaca mengembalikan 200 dengan Cache-Control: no-store dan body sesuai nilai tiruan", async () => {
    const nilaiTiruan = {
      suhuC: 31.2,
      waktu: "2026-10-16T15:30",
    };
    vi.mocked(ambilCuaca).mockResolvedValueOnce(nilaiTiruan);

    const req = new NextRequest("http://localhost:3000/api/v1/cuaca");
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual(nilaiTiruan);
  });

  it("GET /api/v1/cuaca mengembalikan 503 Problem Details (application/problem+json) saat layanan cuaca null", async () => {
    vi.mocked(ambilCuaca).mockResolvedValueOnce(null);

    const req = new NextRequest("http://localhost:3000/api/v1/cuaca");
    const res = await GET(req);

    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("application/problem+json");

    const problem = await res.json();
    expect(problem).toMatchObject({
      status: 503,
      title: "Service Unavailable",
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: "/api/v1/cuaca",
    });
    expect(typeof problem.type).toBe("string");
  });
});
