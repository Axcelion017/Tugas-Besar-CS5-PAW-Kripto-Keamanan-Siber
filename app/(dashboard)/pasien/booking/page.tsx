"use client";

import React, { Suspense } from "react";
import { PatientBookingWorkspace } from "@/features/appointments/booking/PatientBookingWorkspace";

export default function PasienBookingPage() {
  return (
    <Suspense fallback={<div className="text-slate-500 text-sm">Memuat halaman booking...</div>}>
      <PatientBookingWorkspace />
    </Suspense>
  );
}
