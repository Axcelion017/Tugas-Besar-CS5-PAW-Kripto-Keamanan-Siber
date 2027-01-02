"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getUserSession } from "@/lib/auth/auth";
import { getSingleMedicalRecordServerAction } from "@/lib/actions/clinical";
import { createAuditLogServerAction } from "@/lib/actions/audit";
import { PrintableMedicalResume } from "@/components/clinical/PrintableMedicalResume";
import { SignatureVerificationBadge } from "@/components/clinical/SignatureVerificationBadge";
import {
  CanonicalSoapPayload,
  decryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  buildPrintableResumeData,
  mapDbSingleRecord,
  type EnrichedRecordDetail,
} from "./record-detail-mapper";
import { DecryptedRecordSoapSection } from "./DecryptedRecordSoapSection";
import { RecordAttributionCards } from "./RecordAttributionCards";

export function RecordDetailWorkspace({ recordId }: { recordId: string }) {
  const [record, setRecord] = useState<EnrichedRecordDetail | null>(null);
  const [decryptedData, setDecryptedData] = useState<CanonicalSoapPayload | null>(null);
  const [isHmacValid, setIsHmacValid] = useState<boolean | null>(null);
  const [isTampered, setIsTampered] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchRecord() {
      try {
        const dbRes = await getSingleMedicalRecordServerAction(recordId);
        if (active && dbRes.success && dbRes.data) {
          setRecord(mapDbSingleRecord(dbRes.data));
          setIsLoading(false);
          return;
        }
      } catch {
        // Fail-Closed: jangan pernah menyuntikkan mock record jika PostgreSQL gagal/menolak akses
      }

      if (active) {
        setNotFound(true);
        setIsLoading(false);
      }
    }

    void fetchRecord();
    return () => {
      active = false;
    };
  }, [recordId]);

  if (notFound) {
    return (
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Portal Pasien", href: "/pasien" },
            { label: "Rekam Medis", href: "/pasien/rekam-medis" },
            { label: "Berkas Tidak Ditemukan" },
          ]}
        />

        <div className="p-8 md:p-12 rounded-3xl bg-white border border-red-200 shadow-xl max-w-2xl mx-auto my-8 text-center space-y-5">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-600 font-black text-2xl">
            !
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-black uppercase px-2.5 py-1 rounded-full bg-red-100 text-red-800 border border-red-200">
              404 - REKAM MEDIS TIDAK DITEMUKAN
            </span>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight pt-2">
              Berkas Rekam Medis Tidak Ditemukan
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Berkas rekam medis dengan nomor{" "}
              <span className="font-mono font-bold text-slate-800">{recordId}</span> tidak terdaftar
              dalam catatan medis terenkripsi Anda.
            </p>
          </div>
          <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left font-mono">
            Sistem <strong>Zero-Knowledge</strong> menolak mengalihkan ke berkas milik pasien lain
            saat ID tidak valid demi menjaga kerahasiaan data medis.
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              href="/pasien/rekam-medis"
              className="px-6 py-3 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition text-center"
            >
              ← Kembali ke Daftar Rekam Medis
            </Link>
            <Link
              href="/pasien"
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition text-center"
            >
              Dashboard Pasien
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || !record) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center font-sans">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500">
          Memuat berkas rekam medis dan data tenaga kesehatan...
        </p>
      </div>
    );
  }

  const session = getUserSession();
  const patientKey = session?.encryptionKeyHex;

  const handleVerifyAndDecrypt = async (tamper: boolean = false) => {
    setDecryptError(null);

    const payloadToTest = tamper
      ? record.encryptedPayload.slice(0, -4) +
        (record.encryptedPayload.slice(-4).toLowerCase() === "ffff" ? "0000" : "ffff")
      : record.encryptedPayload;

    const result = await decryptMedicalRecordPayload(
      {
        encryptedPayload: payloadToTest,
        ivHex: record.ivHex,
        hmacDigest: record.hmacDigest,
      },
      patientKey,
      {
        patientId: record.patientId,
        recordId: record.recordId,
        version: record.version,
      }
    );

    if (result.ok && !tamper) {
      setIsHmacValid(true);
      setIsTampered(false);
      setDecryptedData(result.data);
      return;
    }

    setIsHmacValid(false);
    setIsTampered(true);
    setDecryptedData(null);
    const errorMsg = result.ok
      ? "PERINGATAN KRIPTO: Manipulasi payload terdeteksi (Tamper Test)."
      : result.message;
    setDecryptError(errorMsg);

    await createAuditLogServerAction({
      action: "HMAC_MISMATCH",
      targetResource: `/api/rme/record/${record.recordId}`,
      severity: "CRITICAL",
      detail: `Fail-Closed Triggered (${tamper ? "TAMPER_TEST" : !result.ok ? result.errorCode : "INTEGRITY_FAIL"}): ${errorMsg}`,
    }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Portal Pasien", href: "/pasien" },
          { label: "Rekam Medis", href: "/pasien/rekam-medis" },
          { label: `Detail Berkas ${recordId}` },
        ]}
      />

      <div className="p-6 md:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                {record.recordId}
              </span>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                Versi {record.version}{" "}
                {record.version > 1 ? "(Addendum Revisi)" : "(Dokumen Utama)"}
              </span>
              <span className="text-xs text-slate-500 font-semibold">Waktu: {record.timestamp}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-2">
              {record.diagnosisShort}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Fasilitas Kesehatan: <strong className="text-slate-800">{record.faskesNama}</strong>
              {record.faskesAlamat && ` • ${record.faskesAlamat}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPrintOpen(true)}
              className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <span>Cetak / Unduh PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleVerifyAndDecrypt(false)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition cursor-pointer"
            >
              Verifikasi & Dekripsi Asli
            </button>
            <button
              type="button"
              onClick={() => void handleVerifyAndDecrypt(true)}
              className="px-4 py-2.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl text-xs font-black uppercase tracking-wider border border-red-300 transition cursor-pointer"
            >
              Simulasi Manipulasi (Tamper Test)
            </button>
          </div>
        </div>

        <RecordAttributionCards record={record} />

        {isHmacValid !== null && (
          <div
            className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between ${
              isHmacValid
                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                : "bg-red-50 border-red-300 text-red-800"
            }`}
          >
            <div>
              {isHmacValid
                ? "Integritas Terkonfirmasi: Nilai HMAC-SHA256 cocok persis dengan kunci rahasia pasien. Data terbukti otentik dari dokter."
                : decryptError ||
                  "GAGAL INTEGRITAS: 1 atau lebih bit payload diubah secara ilegal! Sistem menolak mendekripsi (Fail-Closed)."}
            </div>
            <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-md bg-white border">
              {isTampered ? "Status: Bit Dimanipulasi" : "Status: Payload Murni"}
            </span>
          </div>
        )}

        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs font-mono text-slate-700">
          <p className="font-bold uppercase text-[10px] text-slate-500">
            Parameter Kriptografi Dokumen (RFC 2104 & NIST SP 800-38D):
          </p>
          <p className="truncate">
            • IV (96-bit CSPRNG): <span className="text-blue-700">{record.ivHex}</span>
          </p>
          <p className="truncate">
            • Digest HMAC-SHA256: <span className="text-emerald-700">{record.hmacDigest}</span>
          </p>
          <p className="truncate">
            • Algoritma: <span className="font-bold">AES-256-GCM + HMAC-SHA256 (Zero-Knowledge)</span>
          </p>
        </div>

        <SignatureVerificationBadge
          artifactType="MEDICAL_RECORD"
          artifactId={record.recordId}
          hasSignature={Boolean(record.signatureHex)}
          signingKeyId={record.signingKeyId}
          signatureAlgorithm={record.signatureAlgorithm}
          signedAt={record.signedAt}
        />

        {decryptedData ? (
          <DecryptedRecordSoapSection record={record} decryptedData={decryptedData} />
        ) : (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2 text-xs">
            <p className="font-bold text-slate-700">
              Dokumen rekam medis terenkripsi dengan kunci privat Anda (Zero-Knowledge).
            </p>
            <p className="text-slate-500 text-[11px]">
              Klik tombol <strong>&quot;Verifikasi &amp; Dekripsi Asli&quot;</strong> di bagian atas
              untuk melihat keluhan, diagnosis lengkap, tanda vital, dan resep obat.
            </p>
          </div>
        )}
      </div>

      {isPrintOpen && (
        <PrintableMedicalResume
          data={buildPrintableResumeData(record, decryptedData, session)}
          onClose={() => setIsPrintOpen(false)}
        />
      )}
    </div>
  );
}
