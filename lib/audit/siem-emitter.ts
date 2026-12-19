import "server-only";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

export interface StructuredSiemEvent {
  timestampUtc: string;
  service: "jagamedis-his";
  severity: "INFO" | "WARN" | "CRITICAL";
  action: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  targetResource: string;
  ipAddress: string;
  userAgent?: string;
  detail: string;
}

const SENSITIVE_TOKEN_PATTERNS: Array<[RegExp, string]> = [
  [/\b[0-9a-fA-F]{64}\b/g, "[REDACTED_HEX_256]"],
  [/(password|sandi|secret|token|cookie|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
];

function redactDetailText(raw: string): string {
  let clean = raw;
  for (const [pattern, replacement] of SENSITIVE_TOKEN_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean;
}

/**
 * Memancarkan log audit keamanan terstruktur JSON 1-baris tersinkronisasi UTC ISO-8601
 * ke stdout (untuk kolektor kontainer Docker/SIEM) dan berkas JSONL lokal (best-effort)
 * setelah menyensor kunci 256-bit, token, kata sandi, dan PEM kunci privat.
 */
export function emitStructuredSiemEvent(
  event: Omit<StructuredSiemEvent, "timestampUtc" | "service">
): StructuredSiemEvent {
  const payload: StructuredSiemEvent = {
    timestampUtc: new Date().toISOString(),
    service: "jagamedis-his",
    severity: event.severity,
    action: event.action,
    actorId: event.actorId ?? null,
    actorName: event.actorName,
    actorRole: event.actorRole,
    targetResource: event.targetResource,
    ipAddress: event.ipAddress || "127.0.0.1",
    ...(event.userAgent ? { userAgent: event.userAgent } : {}),
    detail: redactDetailText(event.detail),
  };

  const line = JSON.stringify(payload);
  const shouldEmitStdout =
    process.env.NODE_ENV !== "test" || process.env.SIEM_EMIT_STDOUT === "true";

  if (shouldEmitStdout) {
    process.stdout.write(`${line}\n`);
  }

  const targetLogFile = process.env.SIEM_LOG_FILE?.trim();
  if (targetLogFile) {
    try {
      const resolved = path.resolve(targetLogFile);
      const dir = path.dirname(resolved);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      appendFileSync(resolved, `${line}\n`, "utf8");
    } catch {
      // Best-effort: jangan pernah menghentikan respons klinis karena filesystem read-only
    }
  }

  return payload;
}
