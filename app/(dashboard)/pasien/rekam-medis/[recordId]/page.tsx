"use client";

import React, { use } from "react";
import { RecordDetailWorkspace } from "@/features/medical-records/patient-record-detail/RecordDetailWorkspace";

export default function RecordDetailPage({
  params,
}: {
  params: Promise<{ recordId: string }>;
}) {
  const { recordId } = use(params);
  return <RecordDetailWorkspace recordId={recordId} />;
}
