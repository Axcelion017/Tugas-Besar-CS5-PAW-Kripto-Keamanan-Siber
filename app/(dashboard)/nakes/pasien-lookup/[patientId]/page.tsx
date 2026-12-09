import React, { Suspense } from "react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { PatientDetailWorkspace } from "@/features/medical-records/patient-detail/PatientDetailWorkspace";

async function DoctorPatientDetailContent({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  return <PatientDetailWorkspace patientId={patientId} />;
}

export default function DoctorPatientDetailPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  return (
    <Suspense
      fallback={<DashboardSkeleton noticeText="Memuat profil dan rekam medis pasien..." />}
    >
      <DoctorPatientDetailContent params={params} />
    </Suspense>
  );
}
