import { NextRequest } from "next/server";
import {
  AppointmentStatus,
  AuditAction,
  AuditSeverity,
  ReferralStatus,
} from "@prisma/client";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { extractRequestMeta, requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonBody,
  prismaErrorToProblem,
  problemResponse,
  readPathId,
} from "@/lib/api/problem";
import { UpdateReferralApiSchema } from "@/lib/validations/api-v1";
import { recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/referrals/[id]
 * Detail surat rujukan dengan penegakan Anti-BOLA lintas pasien & lintas faskes.
 */
export async function GET(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["pasien", "staf", "nakes", "admin"], `GET ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Surat Rujukan", instance);
  if (!validId.ok) return validId.response;

  try {
    const ref = await prisma.referral.findUnique({
      where: { id: validId.id },
      include: {
        patient: { select: { id: true, name: true, mrn: true } },
        issuedByDoctor: { select: { id: true, name: true, specialty: true } },
        sourceFaskes: { select: { id: true, nama: true, kota: true } },
        targetFaskes: { select: { id: true, nama: true, kota: true } },
      },
    });

    if (!ref) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Surat rujukan '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    const userFaskesId = auth.session.faskesId || "";
    const isUnauthorizedPasien = auth.role === "pasien" && ref.patientId !== auth.session.id;
    const isUnauthorizedFaskes =
      (auth.role === "staf" || auth.role === "nakes") &&
      ref.sourceFaskesId !== userFaskesId &&
      ref.targetFaskesId !== userFaskesId &&
      ref.issuedByDoctorId !== auth.session.id;

    if (isUnauthorizedPasien || isUnauthorizedFaskes) {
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
        detail: `BOLA Guard: ${auth.role} ${auth.session.id} mencoba mengakses rujukan ${validId.id} tanpa wewenang.`,
      });
      return problemResponse({
        slug: "forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Anda tidak memiliki wewenang untuk melihat surat rujukan ini.",
        instance,
      });
    }

    return jsonOk({
      ...ref,
      validUntil: ref.validUntil.toISOString(),
      createdAt: ref.createdAt.toISOString(),
      updatedAt: ref.updatedAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}

/**
 * PATCH /api/v1/referrals/[id]
 * Pembaruan siklus rujukan (`ACCEPTED` / `COMPLETED` / `CANCELLED`) beserta penerbitan antrean triase opsional.
 */
export async function PATCH(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["staf", "nakes", "pasien", "admin"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const validId = await readPathId(context, "Surat Rujukan", instance);
  if (!validId.ok) return validId.response;

  const parsed = await parseJsonBody(request, UpdateReferralApiSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const existing = await prisma.referral.findUnique({
      where: { id: validId.id },
      include: { targetFaskes: { include: { doctors: { take: 1 } } } },
    });

    if (!existing) {
      return problemResponse({
        slug: "not-found",
        title: "Resource Not Found",
        status: 404,
        detail: `Surat rujukan '${validId.id}' tidak ditemukan.`,
        instance,
      });
    }

    if (auth.role === "pasien") {
      if (existing.patientId !== auth.session.id || parsed.data.status !== "CANCELLED") {
        return problemResponse({
          slug: "forbidden",
          title: "Forbidden",
          status: 403,
          detail: "Pasien hanya berwenang membatalkan (CANCELLED) surat rujukan miliknya sendiri.",
          instance,
        });
      }
    }

    if (
      existing.status === ReferralStatus.COMPLETED ||
      existing.status === ReferralStatus.CANCELLED
    ) {
      return problemResponse({
        slug: "conflict",
        title: "Conflict",
        status: 409,
        detail: `Surat rujukan berstatus ${existing.status} bersifat final dan tidak dapat diubah lagi.`,
        instance,
      });
    }

    let receivingAppointmentId = existing.receivingAppointmentId;
    const updated = await prisma.$transaction(async (tx) => {
      if (
        parsed.data.status === "ACCEPTED" &&
        parsed.data.createTriageAppointment &&
        !receivingAppointmentId
      ) {
        const targetDoctor = existing.targetFaskes?.doctors?.[0] || (await tx.doctor.findFirst());
        if (targetDoctor) {
          const aptId = `APT-REF-${Date.now().toString().slice(-5)}`;
          const now = new Date();
          await tx.appointment.create({
            data: {
              id: aptId,
              patientId: existing.patientId,
              faskesId: existing.targetFaskesId,
              doctorId: targetDoctor.id,
              tanggal: now,
              jam: `${now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB`,
              poli: existing.targetSpecialty,
              keluhanAwal: `Rujukan ${existing.id}: ${existing.clinicalSummary}`,
              consentActive: true,
              consentPin: randomInt(100000, 1000000).toString(),
              status: AppointmentStatus.WAITING_TRIAGE,
              checkInTime: now,
            },
          });
          receivingAppointmentId = aptId;
        }
      }

      return tx.referral.update({
        where: { id: validId.id },
        data: {
          status: parsed.data.status as ReferralStatus,
          notes: parsed.data.notes ?? existing.notes,
          receivingAppointmentId,
        },
      });
    });

    safeRevalidate(["/staf", "/staf/rujukan", "/staf/triase", "/nakes/rujukan"]);

    return jsonOk({
      ...updated,
      validUntil: updated.validUntil.toISOString(),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Surat Rujukan");
  }
}
