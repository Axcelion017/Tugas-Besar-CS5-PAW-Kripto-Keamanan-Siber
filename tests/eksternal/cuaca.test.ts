import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";

function stubFetch(fn: (...args: Parameters<typeof fetch>) => ReturnType<typeof fetch>) {
  const mockedFetch = vi.fn(fn);
  vi.stubGlobal("fetch", mockedFetch);
  return mockedFetch;
}

describe("Layanan Eksternal Cuaca (lib/eksternal/cuaca.ts)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("(a) respons valid mengembalikan { suhuC: 31.2, waktu: '2026-10-16T15:30' } dan URL berisi current=temperature_2m", async () => {
    const mockedFetch = stubFetch(async () =>
      new Response(
        JSON.stringify({
          current: {
            time: "2026-10-16T15:30",
            temperature_2m: 31.2,
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        }
      )
    );

    const hasil = await ambilCuaca();

    expect(hasil).toEqual({
      suhuC: 31.2,
      waktu: "2026-10-16T15:30",
    });
    expect(mockedFetch).toHaveBeenCalledTimes(1);
    const calledUrl = String(mockedFetch.mock.calls[0]?.[0]);
    expect(calledUrl).toContain("current=temperature_2m");
  });

  it("(b) status HTTP 503 mengembalikan null", async () => {
    stubFetch(async () => new Response("Service Unavailable", { status: 503 }));

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
  });

  it("(c) format respons berubah ({ current: { temp: 'panas' } }) mengembalikan null", async () => {
    stubFetch(async () =>
      new Response(
        JSON.stringify({
          current: {
            temp: "panas",
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        }
      )
    );

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
  });

  it("(d) fetch melempar DOMException TimeoutError mengembalikan null", async () => {
    stubFetch(async () => {
      throw new DOMException("habis", "TimeoutError");
    });

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
  });
});
