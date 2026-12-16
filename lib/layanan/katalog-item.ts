import "server-only";

import type { FaskesType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface ItemKatalogPublik {
  id: string;
  kodeFaskes: string;
  nama: string;
  tipe: FaskesType;
  alamat: string;
  kota: string;
  kontak: string;
  status: "ACTIVE" | "QUARANTINED";
}

export async function cariItemTersedia(q: string): Promise<ItemKatalogPublik[]> {
  return prisma.faskes.findMany({
    where: {
      status: "ACTIVE",
      ...(q
        ? {
            nama: {
              contains: q,
              mode: "insensitive",
            },
          }
        : {}),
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
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function ambilDetailItemKatalog(id: string): Promise<ItemKatalogPublik | null> {
  return prisma.faskes.findUnique({
    where: { id },
    select: {
      id: true,
      kodeFaskes: true,
      nama: true,
      tipe: true,
      alamat: true,
      kota: true,
      kontak: true,
      status: true,
    },
  });
}
