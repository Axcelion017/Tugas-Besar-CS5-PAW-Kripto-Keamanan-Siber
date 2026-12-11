import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const BETTER_AUTH_PREFIXES = ["/dasbor", "/admin/pengguna"];

/**
 * Next.js 16 Network Boundary Guard (konvensi resmi `proxy.ts`, pengganti `middleware.ts`).
 * - Rute Modul 10 (`/dasbor/:path*`, `/admin/pengguna/:path*`): pengalihan optimistik ke `/masuk`
 *   menggunakan `getSessionCookie(request)` dari Better Auth (verifikasi penuh tetap di DAL).
 * - Rute HIS JagaMedis (`/beranda`, `/pasien`, `/staf`, `/nakes`, `/admin` lainnya): cek
 *   keberadaan cookie HTTP-Only `resilio_session_token`, dengan validasi penuh di `requireSession()`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isBetterAuthRoute = BETTER_AUTH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isBetterAuthRoute) {
    if (!getSessionCookie(request)) {
      const masukUrl = new URL("/masuk", request.url);
      masukUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(masukUrl);
    }
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get("resilio_session_token")?.value;

  if (!sessionToken || sessionToken.trim().length < 16) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dasbor/:path*",
    "/beranda/:path*",
    "/pasien/:path*",
    "/staf/:path*",
    "/nakes/:path*",
    "/admin/:path*",
  ],
};
