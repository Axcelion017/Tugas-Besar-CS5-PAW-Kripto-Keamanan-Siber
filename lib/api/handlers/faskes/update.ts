import "server-only";
import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import {
  jsonOk,
  parseJsonObject,
  prismaErrorToProblem,
  validatePathId,
  zodProblemResponse,
} from "@/lib/api/problem";
import { UpdateFaskesApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";
import type { FaskesRouteParams } from "./get";

/**
 * PATCH /api/v1/faskes/[id]
 * Pembaruan sebagian data profil faskes (khusus Admin Regulator).
 */
export async function handleUpdateFaskes(request: NextRequest, context: FaskesRouteParams) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], `PATCH ${instance}`);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Faskes", instance);
  if (!validId.ok) return validId.response;

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const parsed = UpdateFaskesApiSchema.safeParse(jsonBody.data);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, instance, 422);
  }

  const data = parsed.data;

  try {
    const updated = await prisma.faskes.update({
      where: { id: validId.id },
      data: {
        ...(data.nama !== undefined ? { nama: data.nama } : {}),
        ...(data.tipe !== undefined ? { tipe: data.tipe as FaskesType } : {}),
        ...(data.alamat !== undefined ? { alamat: data.alamat } : {}),
        ...(data.kota !== undefined ? { kota: data.kota } : {}),
        ...(data.kontak !== undefined ? { kontak: data.kontak } : {}),
        ...(data.spesialisasiList !== undefined
          ? { spesialisasiList: data.spesialisasiList }
          : {}),
        ...(data.kategoriPenyakit !== undefined
          ? { kategoriPenyakit: data.kategoriPenyakit }
          : {}),
      },
    });

    try {
      revalidateTag("faskes", "max");
    } catch {
      // Diabaikan secara aman saat dipanggil di luar request context Next.js (mis. Vitest)
    }
    safeRevalidate("/admin/faskes");

    return jsonOk({
      ...updated,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Faskes");
  }
}
