import { NextRequest } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { checkRateLimit, resetRateLimit } from "@/lib/auth/rateLimit";
import { catatKejadian } from "@/lib/audit-log";
import { problemResponse } from "@/lib/api/problem";

const handler = toNextJsHandler(auth);

const SIGN_IN_RATE_LIMIT = {
  maxAttempts: 5,
  windowMs: 60_000,
};

function ambilIpKlien(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  return forwarded || realIp || "127.0.0.1";
}

async function ekstrakEmailTarget(request: NextRequest): Promise<string | null> {
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    if (typeof body?.email === "string" && body.email.trim().length > 0) {
      return body.email.trim().toLowerCase().slice(0, 120);
    }
  } catch {
    // Abaikan body non-JSON; Better Auth akan menolak permintaan tersebut
  }
  return null;
}

export const GET = handler.GET;

export async function POST(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname === "/api/auth/sign-in/email") {
    const ip = ambilIpKlien(request);
    const targetEmail = await ekstrakEmailTarget(request);
    const ipRateKey = `better-auth:sign-in:ip:${ip}`;
    const emailRateKey = targetEmail ? `better-auth:sign-in:email:${targetEmail}` : null;

    // Dual-key rate limiting (per-IP & per-email target) mencegah bypass melalui rotasi header X-Forwarded-For (VULN-01 / CWE-307)
    const ipLimit = checkRateLimit(ipRateKey, SIGN_IN_RATE_LIMIT);
    const emailLimit = emailRateKey
      ? checkRateLimit(emailRateKey, SIGN_IN_RATE_LIMIT)
      : { allowed: true, retryAfterSeconds: 0 };

    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retryAfterSeconds = Math.max(
        ipLimit.retryAfterSeconds,
        emailLimit.retryAfterSeconds
      );
      catatKejadian("batas_laju_terlampaui", {
        ip,
        rute: "POST /api/auth/sign-in/email",
        scope: !emailLimit.allowed ? "account" : "ip",
        retryAfterSeconds,
      });

      return problemResponse({
        slug: "rate-limited",
        title: "Too Many Requests",
        status: 429,
        detail: `Terlalu banyak percobaan masuk gagal. Coba lagi dalam ${retryAfterSeconds} detik.`,
        instance: pathname,
        headers: {
          "Retry-After": String(retryAfterSeconds),
          "Cache-Control": "no-store, private",
        },
      });
    }

    const response = await handler.POST(request);

    if (response.status === 401) {
      catatKejadian("login_gagal", {
        ip,
        rute: "POST /api/auth/sign-in/email",
        status: 401,
      });
    } else if (response.ok) {
      resetRateLimit(ipRateKey);
      if (emailRateKey) resetRateLimit(emailRateKey);
    }

    return response;
  }

  return handler.POST(request);
}
