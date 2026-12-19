"use client";

import React from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { DoctorKeyManagerClient } from "@/features/keys/DoctorKeyManagerClient";

export default function NakesKunciDigitalPage() {
  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Stasiun Nakes", href: "/nakes" },
            { label: "Kunci & Tanda Tangan Digital" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Manajemen Kunci &amp; Tanda Tangan Digital Dokter (Ed25519)
        </h1>
        <p className="text-xs text-slate-600 font-medium mt-0.5">
          Kelola pasangan kunci asimetris Ed25519 (RFC 8032) untuk non-repudiation Rekam Medis (RME) dan Surat Rujukan lintas faskes, termasuk rotasi berkala serta pencabutan saat kompromi.
        </p>
      </div>

      <DoctorKeyManagerClient />
    </div>
  );
}
