"use server";

import { prisma } from "@/lib/db/prisma";
import { RescheduleAppointmentSchema } from "@/lib/validations/patient";
import {
  AppointmentStatus,
  AuditAction,
  AuditSeverity,
  FaskesStatus,
  Prisma,
} from "@prisma/client";
import { requireSession, recordSecurityAuditBestEffort } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { AppointmentActionResponse } from "@/features/appointments/booking-actions";

/**
 * Server Action: Perubahan jadwal antrean (reschedule) dengan validasi Zod ketat di server
 * agar format tanggal kalender, aturan tanggal tidak di masa lalu, dan jam praktik selalu diperiksa.
 */
export async function updateAppointmentDetailsServerAction(
  appointmentId: string,
  params: { tanggal: string; jam: string; keluhanAwal?: string }
): Promise<AppointmentActionResponse> {
  const auth = await requireSession(
    ["pasien", "staf", "admin"],
    `updateAppointmentDetails:${appointmentId}`
  );
  if (!auth.ok) {
    return { success: false, message: auth.message };
  }

  const parsed = RescheduleAppointmentSchema.safeParse({
    appointmentId,
    tanggal: params?.tanggal,
    jam: params?.jam,
    ...(params?.keluhanAwal !== undefined && params.keluhanAwal !== ""
      ? { keluhanAwal: params.keluhanAwal }
      : {}),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || "_root");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Format tanggal atau waktu perubahan jadwal tidak valid.",
      fieldErrors,
    };
  }

  const { appointmentId: validId, tanggal, jam, keluhanAwal } = parsed.data;

  try {
    const existing = await prisma.appointment.findUnique({
      where: { id: validId },
      include: { faskes: { select: { nama: true, status: true } } },
    });
    if (!existing) {
      return { success: false, message: "Tiket antrean tidak ditemukan." };
    }

    if (auth.role === "pasien" && existing.patientId !== auth.session.id) {
      await recordSecurityAuditBestEffort({
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        action: AuditAction.IDOR_BLOCKED,
        targetResource: `/api/v1/appointments/${validId}`,
        severity: AuditSeverity.CRITICAL,
        detail: `BOLA Guard: Pasien ${auth.session.id} mencoba mengubah jadwal antrean milik pasien ${existing.patientId}.`,
      });
      return {
        success: false,
        message: "403 Forbidden: Anda tidak berwenang mengubah jadwal antrean milik pasien lain.",
      };
    }

    if (existing.faskes?.status === FaskesStatus.QUARANTINED) {
      return {
        success: false,
        message: `Perubahan jadwal ditolak: ${existing.faskes.nama} sedang berstatus KARANTINA.`,
      };
    }

    if (
      existing.status === AppointmentStatus.COMPLETED ||
      existing.status === AppointmentStatus.CANCELLED
    ) {
      return {
        success: false,
        message: "Antrean yang sudah selesai diperiksa atau dibatalkan tidak dapat diubah jadwalnya.",
      };
    }

    const updated = await prisma.appointment.update({
      where: { id: validId },
      data: {
        tanggal: new Date(`${tanggal}T00:00:00.000Z`),
        jam,
        ...(keluhanAwal ? { keluhanAwal } : {}),
      },
    });

    safeRevalidate(["/pasien", "/pasien/booking", "/pasien/audit-log", "/staf", "/nakes"]);

    return {
      success: true,
      message: `Jadwal antrean berhasil diperbarui menjadi ${tanggal} pukul ${jam}.`,
      data: {
        ...updated,
        tanggal: updated.tanggal.toISOString(),
        createdAt: updated.createdAt.toISOString(),
        checkInTime: updated.checkInTime ? updated.checkInTime.toISOString() : null,
      },
    };
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return {
        success: false,
        message:
          "[Prisma P2025] Rekaman tidak ditemukan: Janji temu yang ingin diubah tidak ada di database.",
      };
    }
    const msg = error instanceof Error ? error.message : "Kesalahan server";
    return { success: false, message: `Gagal memperbarui jadwal: ${msg}` };
  }
}

export async function deleteAppointmentServerAction(
  appointmentId: string
): Promise<AppointmentActionResponse> {
  const auth = await requireSession(
    ["pasien", "staf", "admin"],
    `deleteAppointment:${appointmentId}`
  );
  if (!auth.ok) {
    return { success: false, message: auth.message };
  }

  try {
    const existing = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!existing) {
      return { success: false, message: "[Prisma P2025] Tiket antrean tidak ditemukan di database." };
    }

    if (auth.role === "pasien" && existing.patientId !== auth.session.id) {
      await recordSecurityAuditBestEffort({
        actorId: auth.session.id,
        actorName: auth.session.name,
        actorRole: auth.role,
        action: AuditAction.IDOR_BLOCKED,
        targetResource: `/api/v1/appointments/${appointmentId}`,
        severity: AuditSeverity.CRITICAL,
        detail: `BOLA Guard: Pasien ${auth.session.id} mencoba menghapus jadwal antrean milik pasien ${existing.patientId}.`,
      });
      return {
        success: false,
        message: "403 Forbidden: Anda tidak berwenang menghapus jadwal antrean milik pasien lain.",
      };
    }

    await prisma.appointment.delete({ where: { id: appointmentId } });

    safeRevalidate(["/pasien", "/pasien/booking", "/pasien/audit-log", "/staf", "/nakes"]);

    return {
      success: true,
      message: "Tiket antrean berhasil dibatalkan dan dihapus dari basis data.",
      data: { id: appointmentId },
    };
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return {
          success: false,
          message:
            "[Prisma P2025] Rekaman tidak ditemukan: Data antrean yang hendak dihapus tidak ada di database.",
        };
      }
      if (error.code === "P2003") {
        return {
          success: false,
          message:
            "[Prisma P2003/RESTRICT] Larangan hapus: Antrean ini masih terikat dengan data medis/triase lain.",
        };
      }
    }
    const msg = error instanceof Error ? error.message : "Kesalahan server";
    return { success: false, message: `Gagal membatalkan antrean: ${msg}` };
  }
}
