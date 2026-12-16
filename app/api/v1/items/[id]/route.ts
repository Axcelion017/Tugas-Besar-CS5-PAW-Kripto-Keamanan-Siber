import { NextRequest } from "next/server";
import { FaskesType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanItem } from "@/lib/otorisasi";
import { hapusItemMilik } from "@/lib/layanan/item";
import { catatKejadian } from "@/lib/audit-log";
import {
  jsonOk,
  noContentResponse,
  parseJsonObject,
  prismaErrorToProblem,
  problemResponse,
  validatePathId,
  zodProblemResponse,
} from "@/lib/api/problem";
import { FaskesTypeEnum } from "@/lib/validations/api/faskes-appointments";
import { safeRevalidate } from "@/lib/utils/revalidate";

type RouteParams = { params: Promise<{ id: string }> };

const PatchItemIdSchema = z.union(
  [
    z
      .string({ message: "Parameter ID item wajib diisi." })
      .trim()
      .regex(/^[A-Za-z][A-Za-z0-9_-]{2,31}$/, {
        message: "Format ID item string tidak valid.",
      }),
    z.coerce
      .number({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .int({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .positive({ message: "Parameter ID item harus berupa bilangan bulat positif." })
      .transform((n) => String(n)),
  ],
  {
    message:
      "Parameter ID item tidak valid (harus ID faskes valid atau bilangan bulat positif).",
  }
);

const PatchItemStringListItem = z
  .string({ message: "Elemen daftar harus berupa teks." })
  .trim()
  .min(1, { message: "Elemen daftar tidak boleh kosong." })
  .max(100, { message: "Elemen daftar maksimal 100 karakter." });

const PatchItemBodySchema = z
  .strictObject({
    nama: z
      .string({ message: "Nama item faskes harus berupa teks." })
      .trim()
      .min(3, { message: "Nama item faskes minimal 3 karakter." })
      .max(150, { message: "Nama item faskes maksimal 150 karakter." })
      .optional(),
    tipe: FaskesTypeEnum.optional(),
    alamat: z
      .string({ message: "Alamat harus berupa teks." })
      .trim()
      .min(5, { message: "Alamat minimal 5 karakter." })
      .max(500, { message: "Alamat maksimal 500 karakter." })
      .optional(),
    kota: z
      .string({ message: "Kota harus berupa teks." })
      .trim()
      .min(2, { message: "Nama kota minimal 2 karakter." })
      .max(100, { message: "Nama kota maksimal 100 karakter." })
      .optional(),
    kontak: z
      .string({ message: "Kontak harus berupa teks." })
      .trim()
      .min(6, { message: "Kontak minimal 6 karakter." })
      .max(50, { message: "Kontak maksimal 50 karakter." })
      .optional(),
    spesialisasiList: z
      .array(PatchItemStringListItem, {
        message: "spesialisasiList harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 spesialisasi per faskes." })
      .optional(),
    kategoriPenyakit: z
      .array(PatchItemStringListItem, {
        message: "kategoriPenyakit harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 kategori penyakit per faskes." })
      .optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu kolom perubahan wajib diisi.",
  });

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
  const id = PatchItemIdSchema.safeParse(rawId);
  if (!id.success) {
    return zodProblemResponse(id.error, instance, 422);
  }

  const jsonBody = await parseJsonObject(request);
  if (!jsonBody.ok) return jsonBody.response;

  const data = PatchItemBodySchema.safeParse(jsonBody.data);
  if (!data.success) {
    return zodProblemResponse(data.error, instance, 422);
  }

  const cakupan = pengguna.peran === "ADMIN" ? {} : { pemilikId: pengguna.id };
  const payload = data.data;

  try {
    const hasil = await prisma.faskes.updateMany({
      where: {
        id: id.data,
        ...cakupan,
      },
      data: {
        ...(payload.nama !== undefined ? { nama: payload.nama } : {}),
        ...(payload.tipe !== undefined ? { tipe: payload.tipe as FaskesType } : {}),
        ...(payload.alamat !== undefined ? { alamat: payload.alamat } : {}),
        ...(payload.kota !== undefined ? { kota: payload.kota } : {}),
        ...(payload.kontak !== undefined ? { kontak: payload.kontak } : {}),
        ...(payload.spesialisasiList !== undefined
          ? { spesialisasiList: payload.spesialisasiList }
          : {}),
        ...(payload.kategoriPenyakit !== undefined
          ? { kategoriPenyakit: payload.kategoriPenyakit }
          : {}),
      },
    });

    if (hasil.count === 0) {
      catatKejadian("akses_ditolak", {
        userId: pengguna.id,
        itemId: id.data,
        rute: "PATCH /api/v1/items/[id]",
      });
      return problemResponse({
        slug: "not-found",
        title: "Not Found",
        status: 404,
        detail: "Item tidak ditemukan.",
        instance,
      });
    }

    const item = await prisma.faskes.findUnique({
      where: { id: id.data },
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
