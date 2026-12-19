"use client";

import React, { useState } from "react";
import { verifyDocumentSignatureServerAction } from "@/lib/actions/keys";
import type { SignatureVerificationSummary } from "@/features/keys/key-policy";
import { IconShield } from "@/components/ui/Icons";

interface SignatureVerificationBadgeProps {
  artifactType: "MEDICAL_RECORD" | "REFERRAL";
  artifactId: string;
  hasSignature?: boolean;
  signingKeyId?: string | null;
  signatureAlgorithm?: string | null;
  signedAt?: string | null;
  compact?: boolean;
}

export function SignatureVerificationBadge({
  artifactType,
  artifactId,
  hasSignature = false,
  signingKeyId,
  signatureAlgorithm,
  signedAt,
  compact = false,
}: SignatureVerificationBadgeProps) {
  const [summary, setSummary] = useState<SignatureVerificationSummary | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleVerify = async () => {
    setIsVerifying(true);
    setErrorMsg(null);
    try {
      const res = await verifyDocumentSignatureServerAction({
        artifactType,
        artifactId,
      });
      if (!res.success || !res.summary) {
        setErrorMsg(res.message || "Gagal memverifikasi tanda tangan digital.");
        return;
      }
      setSummary(res.summary);
    } catch {
      setErrorMsg("Layanan verifikasi tanda tangan tidak dapat dijangkau.");
    } finally {
      setIsVerifying(false);
    }
  };

  const statusTone = summary
    ? summary.verified
      ? summary.status === "VERIFIED_ACTIVE"
        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
        : "bg-amber-50 border-amber-300 text-amber-900"
      : "bg-red-50 border-red-300 text-red-900"
    : hasSignature
    ? "bg-slate-50 border-slate-200 text-slate-800"
    : "bg-slate-50 border-dashed border-slate-300 text-slate-600";

  const statusLabel = summary
    ? summary.status === "VERIFIED_ACTIVE"
      ? "Terverifikasi Ed25519 (Kunci Aktif)"
      : summary.status === "VERIFIED_HISTORICAL_ROTATED"
      ? "Terverifikasi Historis (Kunci Dirotasi)"
      : summary.status === "VERIFIED_PRE_COMPROMISE"
      ? "Terverifikasi Pra-Kompromi (Historis)"
      : summary.status === "UNSIGNED"
      ? "Belum Ditandatangani"
      : "Ditolak / Tidak Valid (Fail-Closed)"
    : hasSignature
    ? `Tertandatangani ${signatureAlgorithm || "Ed25519"}`
    : "Belum Ditandatangani Ed25519";

  if (compact) {
    return (
      <div className={`inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] ${statusTone}`}>
        <IconShield size={13} className="shrink-0" />
        <span className="font-bold">{statusLabel}</span>
        {summary?.fingerprintShort && (
          <span className="font-mono text-[10px] opacity-80">FP: {summary.fingerprintShort}</span>
        )}
        <button
          type="button"
          disabled={isVerifying}
          onClick={() => void handleVerify()}
          className="px-2 py-0.5 rounded-lg bg-white/90 hover:bg-white border border-slate-300 text-[10px] font-black uppercase text-slate-800 cursor-pointer disabled:opacity-50"
        >
          {isVerifying ? "Memverifikasi..." : "Verifikasi"}
        </button>
        {errorMsg && <span className="text-[10px] text-red-700 font-semibold">{errorMsg}</span>}
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-2xl border space-y-2 text-xs ${statusTone}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <IconShield size={16} className="shrink-0" />
          <div className="min-w-0">
            <p className="font-black uppercase text-[11px] tracking-wider">{statusLabel}</p>
            <p className="text-[11px] opacity-85 truncate">
              {summary
                ? summary.message
                : signingKeyId
                ? `ID Kunci: ${signingKeyId}${signedAt ? ` • ${new Date(signedAt).toLocaleString("id-ID")} WIB` : ""}`
                : "Klik verifikasi untuk memeriksa keaslian penandatangan di registri kunci e-KYD."}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={isVerifying}
          onClick={() => void handleVerify()}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-[11px] font-black uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-50"
        >
          {isVerifying ? "Memverifikasi..." : "Verifikasi Ulang Tanda Tangan"}
        </button>
      </div>

      {summary?.fingerprintShort && (
        <div className="pt-2 border-t border-black/10 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px]">
          <span>Algoritma: {summary.algorithm || "Ed25519"}</span>
          <span>Kunci: {summary.signingKeyId} (v{summary.keyVersion ?? "-"})</span>
          <span>SHA-256 FP: {summary.fingerprintShort}</span>
          {summary.keyStatus && <span>Status Kunci: {summary.keyStatus}</span>}
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="text-[11px] font-bold text-red-800">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
