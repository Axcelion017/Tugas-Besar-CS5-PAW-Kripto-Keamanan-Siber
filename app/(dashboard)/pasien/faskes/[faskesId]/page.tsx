"use client";

import { use } from "react";
import { FaskesDetailWorkspace } from "@/features/faskes/components/FaskesDetailWorkspace";

export default function FaskesDetailPage({
  params,
}: {
  params: Promise<{ faskesId: string }>;
}) {
  const { faskesId } = use(params);
  return <FaskesDetailWorkspace faskesId={faskesId} />;
}
