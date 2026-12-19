"use server";

import { AuditAction, AuditSeverity, SigningKeyStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  ED25519_ALGORITHM,
  formatFingerprintShort,
  generateEd25519KeyPair,
  wrapPrivateKeyWithKek,
} from "@/lib/crypto";
import { recordSecurityAuditBestEffort, requireSession } from "@/features/auth/guard";
import { safeRevalidate } from "@/lib/utils/revalidate";
import { resolveKeyWrapKekHex } from "./signing-service";
import { serializePublicKey, type PublicSigningKeyDTO } from "./key-dto";

const RotateKeySchema = z.object({
  reason: z
    .string({ message: "Alasan rotasi harus berupa teks." })
    .trim()
    .max(200, { message: "Alasan rotasi maksimal 200 karakter." })
    .optional(),
});

const RevokeKeySchema = z.object({
  keyId: z
    .string({ message: "ID kunci wajib diisi." })
    .trim()
    .min(3, { message: "ID kunci tidak valid." }),
  mode: z.enum(["REVOKED", "COMPROMISED"], {
    message: "Mode pencabutan harus REVOKED atau COMPROMISED.",
  }),
  reason: z
    .string({ message: "Alasan pencabutan wajib diisi." })
    .trim()
    .min(8, { message: "Alasan pencabutan minimal 8 karakter." })
    .max(300, { message: "Alasan pencabutan maksimal 300 karakter." }),
  compromisedAtIso: z.string().optional(),
});

/**
 * Mengambil registri kunci publik Ed25519 (Dokter: miliknya sendiri; Admin: registri e-KYD nasional).
 * Kunci privat terenkripsi TIDAK PERNAH dikirim ke browser.
 */
export async function getSigningKeyWorkspaceServerAction(): Promise<{
  success: boolean;
  keys: PublicSigningKeyDTO[];
  message?: string;
}> {
  const auth = await requireSession(["nakes", "admin"], "/nakes/kunci-digital");
  if (!auth.ok) {
    return { success: false, keys: [], message: auth.message };
  }

  const where = auth.role === "admin" ? {} : { doctorId: auth.session.id };
  const rows = await prisma.doctorSigningKey.findMany({
    where,
    include: {
      doctor: { select: { name: true, strNumber: true, specialty: true } },
      _count: { select: { medicalRecords: true, referrals: true } },
    },
    orderBy: [{ doctorId: "asc" }, { version: "desc" }],
  });

  return {
    success: true,
    keys: rows.map(serializePublicKey),
  };
}

/**
 * Membangkitkan pasangan kunci Ed25519 baru untuk Dokter DPJP aktif (bila belum ada kunci ACTIVE).
 */
export async function generateDoctorSigningKeyServerAction(): Promise<{
  success: boolean;
  key?: PublicSigningKeyDTO;
  message: string;
}> {
  const auth = await requireSession(["nakes"], "/nakes/kunci-digital");
  if (!auth.ok) return { success: false, message: auth.message };

  const doctorId = auth.session.id;
  const existingActive = await prisma.doctorSigningKey.findFirst({
    where: { doctorId, status: SigningKeyStatus.ACTIVE },
  });
  if (existingActive) {
    return {
      success: false,
      message: `Kunci Ed25519 aktif v${existingActive.version} sudah tersedia. Gunakan fitur Rotasi Kunci bila ingin mengganti kunci.`,
    };
  }

  const latest = await prisma.doctorSigningKey.findFirst({
    where: { doctorId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;
  const keyId = `DSK-${doctorId.replace(/[^A-Za-z0-9]/g, "")}-V${nextVersion}-${Date.now().toString().slice(-4)}`;

  const pair = await generateEd25519KeyPair();
  const wrapped = await wrapPrivateKeyWithKek(
    pair.privateKeyPem,
    resolveKeyWrapKekHex(),
    { doctorId, keyId }
  );

  const created = await prisma.doctorSigningKey.create({
    data: {
      id: keyId,
      doctorId,
      algorithm: ED25519_ALGORITHM,
      publicKeyPem: pair.publicKeyPem,
      fingerprintSha256: pair.fingerprintSha256,
      encryptedPrivateKeyHex: wrapped.encryptedPrivateKeyHex,
      privateKeyIvHex: wrapped.privateKeyIvHex,
      status: SigningKeyStatus.ACTIVE,
      version: nextVersion,
    },
    include: {
      doctor: { select: { name: true, strNumber: true, specialty: true } },
      _count: { select: { medicalRecords: true, referrals: true } },
    },
  });

  await recordSecurityAuditBestEffort({
    actorId: auth.session.id,
    actorName: auth.session.name,
    actorRole: auth.role,
    action: AuditAction.KEY_GENERATED,
    targetResource: `/nakes/kunci-digital/${created.id}`,
    severity: AuditSeverity.INFO,
    detail: `Dokter ${auth.session.name} membangkitkan pasangan kunci Ed25519 v${nextVersion} (FP ${formatFingerprintShort(created.fingerprintSha256)}).`,
  });

  safeRevalidate(["/nakes/kunci-digital", "/admin/verifikasi-kyd"]);
  return {
    success: true,
    key: serializePublicKey(created),
    message: `Pasangan kunci Ed25519 v${nextVersion} berhasil dibangkitkan dan didaftarkan ke registri e-KYD.`,
  };
}

/**
 * Merotasi kunci Ed25519 Dokter DPJP secara atomik:
 * menandai kunci ACTIVE lama menjadi ROTATED (dokumen historis tetap valid) dan menerbitkan kunci ACTIVE v+1.
 */
export async function rotateDoctorSigningKeyServerAction(input?: {
  reason?: string;
}): Promise<{
  success: boolean;
  key?: PublicSigningKeyDTO;
  message: string;
}> {
  const auth = await requireSession(["nakes"], "/nakes/kunci-digital");
  if (!auth.ok) return { success: false, message: auth.message };

  const parsed = RotateKeySchema.safeParse(input ?? {});
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Input rotasi tidak valid.",
    };
  }

  const doctorId = auth.session.id;
  const now = new Date();
  const latest = await prisma.doctorSigningKey.findFirst({
    where: { doctorId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;
  const keyId = `DSK-${doctorId.replace(/[^A-Za-z0-9]/g, "")}-V${nextVersion}-${Date.now().toString().slice(-4)}`;

  const pair = await generateEd25519KeyPair();
  const wrapped = await wrapPrivateKeyWithKek(
    pair.privateKeyPem,
    resolveKeyWrapKekHex(),
    { doctorId, keyId }
  );

  const created = await prisma.$transaction(async (tx) => {
    await tx.doctorSigningKey.updateMany({
      where: { doctorId, status: SigningKeyStatus.ACTIVE },
      data: {
        status: SigningKeyStatus.ROTATED,
        rotatedAt: now,
      },
    });

    return tx.doctorSigningKey.create({
      data: {
        id: keyId,
        doctorId,
        algorithm: ED25519_ALGORITHM,
        publicKeyPem: pair.publicKeyPem,
        fingerprintSha256: pair.fingerprintSha256,
        encryptedPrivateKeyHex: wrapped.encryptedPrivateKeyHex,
        privateKeyIvHex: wrapped.privateKeyIvHex,
        status: SigningKeyStatus.ACTIVE,
        version: nextVersion,
      },
      include: {
        doctor: { select: { name: true, strNumber: true, specialty: true } },
        _count: { select: { medicalRecords: true, referrals: true } },
      },
    });
  });

  await recordSecurityAuditBestEffort({
    actorId: auth.session.id,
    actorName: auth.session.name,
    actorRole: auth.role,
    action: AuditAction.KEY_ROTATED,
    targetResource: `/nakes/kunci-digital/${created.id}`,
    severity: AuditSeverity.WARN,
    detail: `Dokter ${auth.session.name} melakukan rotasi kunci Ed25519 ke v${nextVersion} (FP ${formatFingerprintShort(created.fingerprintSha256)}).${parsed.data.reason ? ` Alasan: ${parsed.data.reason}` : ""}`,
  });

  safeRevalidate(["/nakes/kunci-digital", "/admin/verifikasi-kyd"]);
  return {
    success: true,
    key: serializePublicKey(created),
    message: `Rotasi kunci berhasil: kunci lama berstatus ROTATED (historis tetap terverifikasi) dan kunci aktif baru adalah v${nextVersion}.`,
  };
}

/**
 * Mencabut kunci Ed25519 (REVOKED atau COMPROMISED) oleh Dokter pemilik kunci atau Admin Regulator.
 */
export async function revokeDoctorSigningKeyServerAction(input: {
  keyId: string;
  mode: "REVOKED" | "COMPROMISED";
  reason: string;
  compromisedAtIso?: string;
}): Promise<{ success: boolean; message: string }> {
  const auth = await requireSession(["nakes", "admin"], "/nakes/kunci-digital");
  if (!auth.ok) return { success: false, message: auth.message };

  const parsed = RevokeKeySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Parameter pencabutan kunci tidak valid.",
    };
  }

  const existing = await prisma.doctorSigningKey.findUnique({
    where: { id: parsed.data.keyId },
  });
  if (!existing) {
    return { success: false, message: `Kunci '${parsed.data.keyId}' tidak ditemukan.` };
  }

  if (auth.role === "nakes" && existing.doctorId !== auth.session.id) {
    await recordSecurityAuditBestEffort({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.role,
      action: AuditAction.IDOR_BLOCKED,
      targetResource: `/nakes/kunci-digital/${existing.id}`,
      severity: AuditSeverity.CRITICAL,
      detail: `BOLA Guard: Dokter ${auth.session.id} mencoba mencabut kunci milik dokter ${existing.doctorId}.`,
    });
    return {
      success: false,
      message: "Anda hanya berwenang mencabut kunci tanda tangan milik Anda sendiri.",
    };
  }

  const now = new Date();
  let compromisedAt: Date | null = null;
  if (parsed.data.mode === "COMPROMISED") {
    const candidate = parsed.data.compromisedAtIso ? new Date(parsed.data.compromisedAtIso) : now;
    compromisedAt = Number.isNaN(candidate.getTime()) ? now : candidate;
  }

  await prisma.doctorSigningKey.update({
    where: { id: existing.id },
    data: {
      status:
        parsed.data.mode === "COMPROMISED"
          ? SigningKeyStatus.COMPROMISED
          : SigningKeyStatus.REVOKED,
      revokedAt: now,
      compromisedAt,
      revokeReason: parsed.data.reason,
    },
  });

  await recordSecurityAuditBestEffort({
    actorId: auth.session.id,
    actorName: auth.session.name,
    actorRole: auth.role,
    action: AuditAction.KEY_REVOKED,
    targetResource: `/nakes/kunci-digital/${existing.id}`,
    severity: parsed.data.mode === "COMPROMISED" ? AuditSeverity.CRITICAL : AuditSeverity.WARN,
    detail: `${auth.role.toUpperCase()} ${auth.session.name} mengubah status kunci ${existing.id} (v${existing.version}, dokter ${existing.doctorId}) menjadi ${parsed.data.mode}. Alasan: ${parsed.data.reason}`,
  });

  safeRevalidate(["/nakes/kunci-digital", "/admin/verifikasi-kyd", "/admin/siem-monitor"]);
  return {
    success: true,
    message: `Kunci ${existing.id} (v${existing.version}) berhasil ditandai ${parsed.data.mode}.`,
  };
}
