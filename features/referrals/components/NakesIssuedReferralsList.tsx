"use client";

import React from "react";
import type { SerializedReferral } from "@/lib/actions/referral";
import { SignatureVerificationBadge } from "@/components/clinical/SignatureVerificationBadge";

interface NakesIssuedReferralsListProps {
  referrals: SerializedReferral[];
}

export function NakesIssuedReferralsList({ referrals }: NakesIssuedReferralsListProps) {
  if (referrals.length === 0) return null;

  return (
    <section className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">
          Riwayat Surat Rujukan Digital (PostgreSQL)
        </h2>
        <span className="text-xs font-bold text-slate-500">{referrals.length} Tiket</span>
      </div>
      <div className="divide-y divide-slate-100">
        {referrals.slice(0, 10).map((ref) => (
          <div
            key={ref.id}
            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          >
            <div className="space-y-1.5">
              <p className="font-bold text-slate-900">
                {ref.patientName} →{" "}
                <span className="text-emerald-700">{ref.targetFaskesName}</span> (
                {ref.targetSpecialty})
              </p>
              <p className="text-slate-600 line-clamp-1">{ref.clinicalSummary}</p>
              <SignatureVerificationBadge
                artifactType="REFERRAL"
                artifactId={ref.id}
                hasSignature={Boolean(ref.signatureHex)}
                signingKeyId={ref.signingKeyId}
                signatureAlgorithm={ref.signatureAlgorithm}
                signedAt={ref.signedAt}
                compact
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-[11px] text-slate-500">{ref.id}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                {ref.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
