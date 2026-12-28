"use client";

import React, { Suspense } from "react";
import { TriageWorkspace } from "@/features/triage/components/TriageWorkspace";

export default function TriasePemeriksaanAwalPage() {
  return (
    <Suspense fallback={<div className="text-slate-500 text-sm p-6">Memuat halaman triase...</div>}>
      <TriageWorkspace />
    </Suspense>
  );
}
