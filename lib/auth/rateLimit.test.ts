import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  checkRateLimit,
  resetRateLimit,
  clearAllRateLimits,
  UNIFORM_LOGIN_ERROR,
  DUMMY_BCRYPT_HASH,
} from "@/lib/auth/rateLimit";
import { normalizeRole } from "@/lib/auth/types";

describe("lib/auth/rateLimit & normalizeRole — Proteksi Brute-Force & Anti-Enumeration (Unit Test)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T09:00:00.000Z"));
    clearAllRateLimits();
  });

  afterEach(() => {
    clearAllRateLimits();
    vi.useRealTimers();
  });

  it("menyediakan pesan gagal login seragam (CWE-204) dan dummy hash Bcrypt $2b$10$", () => {
    expect(UNIFORM_LOGIN_ERROR).toBe("Kredensial atau kata sandi tidak valid.");
    expect(DUMMY_BCRYPT_HASH.startsWith("$2b$10$")).toBe(true);
  });

  it("membatasi percobaan melebihi maxAttempts dan memulihkan kuota setelah jendela waktu geser berakhir", () => {
    const kunci = "login:uji:pengguna1@uji.local";

    const r1 = checkRateLimit(kunci, { maxAttempts: 3, windowMs: 60_000 });
    const r2 = checkRateLimit(kunci, { maxAttempts: 3, windowMs: 60_000 });
    const r3 = checkRateLimit(kunci, { maxAttempts: 3, windowMs: 60_000 });
    const r4 = checkRateLimit(kunci, { maxAttempts: 3, windowMs: 60_000 });

    expect(r1).toEqual({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
    expect(r2).toEqual({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
    expect(r3).toEqual({ allowed: true, remaining: 0, retryAfterSeconds: 0 });
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSeconds).toBe(60);

    // Majukan waktu melewati jendela 60 detik
    vi.advanceTimersByTime(60_001);
    const r5 = checkRateLimit(kunci, { maxAttempts: 3, windowMs: 60_000 });
    expect(r5).toEqual({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  });

  it("resetRateLimit menghapus riwayat percobaan hanya untuk kunci target", () => {
    checkRateLimit("login:a", { maxAttempts: 1, windowMs: 60_000 });
    checkRateLimit("login:b", { maxAttempts: 1, windowMs: 60_000 });

    expect(checkRateLimit("login:a", { maxAttempts: 1, windowMs: 60_000 }).allowed).toBe(false);
    resetRateLimit("login:a");

    expect(checkRateLimit("login:a", { maxAttempts: 1, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit("login:b", { maxAttempts: 1, windowMs: 60_000 }).allowed).toBe(false);
  });

  it.each([
    { masukan: "doctor" as const, harapan: "nakes" },
    { masukan: "patient" as const, harapan: "pasien" },
    { masukan: "nakes" as const, harapan: "nakes" },
    { masukan: "pasien" as const, harapan: "pasien" },
    { masukan: "staf" as const, harapan: "staf" },
    { masukan: "admin" as const, harapan: "admin" },
  ])("normalizeRole($masukan) -> $harapan", ({ masukan, harapan }) => {
    expect(normalizeRole(masukan)).toBe(harapan);
  });
});
