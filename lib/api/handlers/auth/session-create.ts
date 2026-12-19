import "server-only";
import { NextRequest } from "next/server";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
} from "@/lib/api/problem";
import { applySetCookieHeaders } from "@/lib/auth/better-auth-session";
import { LoginSchema } from "@/lib/validations/auth";
import { authenticateAndCreateSession } from "@/lib/api/services/session-service";

/**
 * POST /api/v1/auth/session
 * Autentikasi kredensial Bcrypt terpadu Better Auth dengan anti-enumeration (CWE-204),
 * rate limiting (429 + Retry-After), cookie HTTP-Only `better-auth.session_token`,
 * dan respons galat standar RFC 9457.
 */
export async function handleCreateAuthSession(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const parsed = await parseJsonBody(request, LoginSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await authenticateAndCreateSession(
      request,
      parsed.data.identifier,
      parsed.data.password
    );

    if (!result.ok) {
      return problemResponse({
        slug: result.slug,
        title: result.title,
        status: result.status,
        detail: result.message,
        instance,
        ...(result.retryAfterSeconds
          ? { headers: { "Retry-After": String(result.retryAfterSeconds) } }
          : {}),
      });
    }

    const response = jsonOk(
      {
        authenticated: true,
        session: result.session,
        targetRole: result.targetRole,
      },
      200
    );

    applySetCookieHeaders(response.headers, result.setCookies);
    return response;
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Sesi Autentikasi");
  }
}
