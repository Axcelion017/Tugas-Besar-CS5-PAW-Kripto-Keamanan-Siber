import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Next.js 16 Network Boundary Guard terpadu (`proxy.ts`) berbasis Better Auth.
 * Memeriksa keberadaan cookie sesi HTTP-Only `better-auth.session_token` via
 * `getSessionCookie(request)` sebagai gerbang optimistik sebelum render.
 * Validasi penuh tanda tangan, masa berlaku, peran (RBAC), dan kepemilikan tetap
 * ditegakkan di sisi server melalui `requireSession()`, `requireApiSession()`, dan `lib/dal.ts`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!getSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/beranda/:path*",
    "/pasien/:path*",
    "/staf/:path*",
    "/nakes/:path*",
    "/admin/:path*",
  ],
};
