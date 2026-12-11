import { NextRequest } from "next/server";
import { FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanItem } from "@/lib/otorisasi";
import { hapusItemMilik } from "@/lib/layanan/item";
import {
  jsonOk,
  noContentResponse,
  parseJsonObject,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
  zodProblemResponse,
} from "@/lib/api/problem";
import { UpdateFaskesApiSchema } from "@/lib/validations/api/faskes-appointments";
import { safeRevalidate } from "@/lib/utils/revalidate";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk mengakses item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Item", instance);
  if (!validId.ok) return validId.response;

  try {
    const item = await prisma.faskes.findFirst({
      where: {
        id: validId.id,
        ...cakupanItem(pengguna),
      },
      select: {
        id: true,
        kodeFaskes: true,
        nama: true,
        tipe: true,
        alamat: true,
        kota: true,
        kontak: true,
        status: true,
        pemilikId: true,
        createdAt: true,
      },
    });

    if (!item) {
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    return jsonOk({
      ...item,
      createdAt: item.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk memperbarui item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Item", instance);
  if (!validId.ok) return validId.response;

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const parsed = UpdateFaskesApiSchema.safeParse(jsonBody.data);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, instance, 422);
  }

  const data = parsed.data;

  try {
    const updated = await prisma.faskes.updateMany({
      where: {
        id: validId.id,
        ...cakupanItem(pengguna),
      },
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

    if (updated.count === 0) {
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    const item = await prisma.faskes.findUnique({
      where: { id: validId.id },
      select: {
        id: true,
        kodeFaskes: true,
        nama: true,
        tipe: true,
        alamat: true,
        kota: true,
        kontak: true,
        status: true,
        pemilikId: true,
        createdAt: true,
      },
    });

    safeRevalidate("/dasbor");

    return jsonOk({
      ...item,
      createdAt: item?.createdAt.toISOString(),
    });
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}

export async function DELETE(request: NextRequest, context: RouteParams) {
  const instance = request.nextUrl.pathname;
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse({
      slug: "unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Autentikasi diperlukan untuk menghapus item ini.",
      instance,
    });
  }

  const { id: rawId } = await context.params;
  const validId = validatePathId(rawId, "Item", instance);
  if (!validId.ok) return validId.response;

  try {
    const hasil = await hapusItemMilik(pengguna, validId.id);
    if (hasil.count === 0) {
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    safeRevalidate("/dasbor");
    return noContentResponse();
  } catch (error) {
    return prismaErrorToProblem(error, instance, "Item");
  }
}
