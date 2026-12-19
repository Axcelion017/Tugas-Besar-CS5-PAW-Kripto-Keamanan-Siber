import "server-only";
import { NextRequest } from "next/server";
import { AuditAction, AuditSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  noContentResponse,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
} from "@/lib/api/problem";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { FamilyMemberRouteParams } from "./family-update";

/**
 * DELETE /api/v1/patients/me/family-members/[id]
 * Menghapus profil tanggungan keluarga milik pasien aktif (Anti-BOLA — UR-P11).
 */
export async function handleDeleteFamilyMember(
  request: NextRequest,
  context: FamilyMemberRouteParams
) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien"], `DELETE ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Anggota Keluarga", instance);
  if (!validId.ok) return validId.response;

  try {
    const existing = await prisma.familyMember.findUnique({ where: { id: validId.id } });
    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Anggota keluarga '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (existing.patientId !== auth.session.id) {
      const meta = extractRequestMeta(request);
      await recordSecurityAuditBestEffort({
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        action: AuditAction.IDOR_BLOCKED,
        targetResource: instance,
        severity: AuditSeverity.CRITICAL,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        detail: `BOLA Guard: Pasien ${auth.session.id} mencoba menghapus anggota keluarga ${validId.id} milik pasien ${existing.patientId}.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak berwenang menghapus anggota keluarga milik akun lain.",
        instance,
      });
    }

    await prisma.familyMember.delete({ where: { id: validId.id } });
    safeRevalidate(["/pasien", "/pasien/profil"]);

    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Anggota Keluarga");
  }
}
