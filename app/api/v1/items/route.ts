import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cariItemTersedia } from "@/lib/layanan/katalog-item";
import { zodProblemResponse } from "@/lib/api/problem";

const SkemaCariItem = z
  .string({ message: "Parameter pencarian harus berupa teks." })
  .trim()
  .max(50, { message: "Parameter pencarian maksimal 50 karakter." });

export async function GET(request: NextRequest) {
  const rawQ = request.nextUrl.searchParams.get("q") ?? "";
  const parsed = SkemaCariItem.safeParse(rawQ);
  if (!parsed.success) {
    return zodProblemResponse(parsed.error, request.nextUrl.pathname, 422);
  }

  const items = await cariItemTersedia(parsed.data);
  return NextResponse.json(items);
}
