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

export const GET = handler.GET;

export async function POST(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname === "/api/auth/sign-in/email") {
    const ip = ambilIpKlien(request);
    const rateKey = `better-auth:sign-in:${ip}`;
    const rl = checkRateLimit(rateKey, SIGN_IN_RATE_LIMIT);

    if (!rl.allowed) {
      catatKejadian("batas_laju_terlampaui", {
        ip,
        rute: "POST /api/auth/sign-in/email",
        retryAfterSeconds: rl.retryAfterSeconds,
      });

      return problemResponse({
        slug: "rate-limited",
        title: "Too Many Requests",
        status: 429,
        detail: `Terlalu banyak percobaan masuk gagal. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        instance: pathname,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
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
      resetRateLimit(rateKey);
    }

    return response;
  }

  return handler.POST(request);
}
