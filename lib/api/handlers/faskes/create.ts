import "server-only";
import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { FaskesStatus, FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/api/auth";
import { jsonOk, parseJsonBody, prismaErrorToProblem } from "@/lib/api/problem";
import { CreateFaskesApiSchema } from "@/lib/validations/api-v1";
import { safeRevalidate } from "@/lib/utils/revalidate";

/**
 * POST /api/v1/faskes
 * Menambahkan fasilitas kesehatan baru (khusus peran Admin Regulator — UR-A03).
 * JSON rusak -> 400, validasi isi Zod gagal -> 422, sukses -> 201 Created + header Location.
 */
export async function handleCreateFaskes(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = await requireApiSession(request, ["admin"], "POST /api/v1/faskes");
  if (!auth.ok) return auth.response;

  const parsedBody = await parseJsonBody(request, CreateFaskesApiSchema);
  if (!parsedBody.ok) return parsedBody.response;

  const data = parsedBody.data;
  const id = data.id || `FAS-${Date.now().toString().slice(-6)}`;

  try {
    const created = await prisma.faskes.create({
      data: {
        id,
        kodeFaskes: data.kodeFaskes,
        nama: data.nama,
        tipe: data.tipe as FaskesType,
        alamat: data.alamat,
        kota: data.kota,
        kontak: data.kontak,
        spesialisasiList: data.spesialisasiList,
        kategoriPenyakit: data.kategoriPenyakit,
        status: FaskesStatus.ACTIVE,
      },
    });

    try {
      revalidateTag("faskes", "max");
    } catch {
      // Diabaikan secara aman saat dipanggil di luar request context Next.js (mis. Vitest)
    }
    safeRevalidate("/admin/faskes");

    return jsonOk(
      {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
      201,
      { Location: `/api/v1/faskes/${created.id}` }
    );
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Faskes");
  }
}
