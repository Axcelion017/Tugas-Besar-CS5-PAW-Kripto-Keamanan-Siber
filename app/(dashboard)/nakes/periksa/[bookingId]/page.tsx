import React, { Suspense } from "react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ExamWorkspace } from "@/features/medical-records/exam/ExamWorkspace";

async function ClinicalExaminationContent({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  return <ExamWorkspace bookingId={bookingId} />;
}

export default function ClinicalExaminationPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  return (
    <Suspense
      fallback={<DashboardSkeleton noticeText="Memuat lembar pemeriksaan klinis DPJP..." />}
    >
      <ClinicalExaminationContent params={params} />
    </Suspense>
  );
}
