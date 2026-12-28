"use client";

import React, { Suspense } from "react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { PatientProfileWorkspace } from "@/features/auth/profile/PatientProfileWorkspace";

export default function PasienProfilPage() {
  return (
    <Suspense fallback={<DashboardSkeleton noticeText="Memuat data profil & anggota keluarga..." />}>
      <PatientProfileWorkspace />
    </Suspense>
  );
}
