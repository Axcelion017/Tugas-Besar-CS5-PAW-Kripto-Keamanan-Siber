import "server-only";
import { NextRequest } from "next/server";
import { jsonOk } from "@/lib/api/problem";
import { applySetCookieHeaders } from "@/lib/auth/better-auth-session";
import { revokeSessionFromRequest } from "@/lib/api/services/session-service";

/**
 * DELETE /api/v1/auth/session
 * Mencabut sesi aktif Better Auth di PostgreSQL dan membersihkan cookie sesi HTTP-Only.
 */
export async function handleDeleteAuthSession(request: NextRequest) {
  const setCookies = await revokeSessionFromRequest(request);

  const response = jsonOk({
    loggedOut: true,
    message: "Sesi berhasil dicabut dan dibersihkan.",
  });

  applySetCookieHeaders(response.headers, setCookies);
  response.cookies.delete("better-auth.session_token");
  response.cookies.delete("resilio_user_role");
  return response;
}
