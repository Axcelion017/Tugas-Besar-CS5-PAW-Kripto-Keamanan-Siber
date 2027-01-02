"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import type { KycSubmission } from "@/lib/types";
import {
  approveKycServerAction,
  rejectKycServerAction,
  getKycSubmissionsServerAction,
} from "@/lib/actions/auth";
import { KycPreviewModal } from "./KycPreviewModal";
import { VerificationRejectModal } from "./VerificationRejectModal";

interface RawKycRow {
  id: string;
  userId: string;
  namaLengkap: string;
  nik: string;
  birthDate: Date;
  alamat: string;
  ktpUrl: string;
  selfieUrl: string;
  watermarkText: string;
  submittedAt: Date;
  status: string;
  alasanPenolakan?: string | null;
}

export function KycVerificationWorkspace() {
  const [kycList, setKycList] = useState<KycSubmission[]>([]);
  const [selectedKyc, setSelectedKyc] = useState<KycSubmission | null>(null);
  const [previewKyc, setPreviewKyc] = useState<KycSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadKycFromDb = useCallback(async () => {
    try {
      const dbRes = await getKycSubmissionsServerAction();
      if (dbRes.success && Array.isArray(dbRes.data)) {
        const mapped: KycSubmission[] = (dbRes.data as RawKycRow[]).map((d) => ({
          id: d.id,
          userId: d.userId,
          namaLengkap: d.namaLengkap,
          nik: d.nik,
          tanggalLahir: new Date(d.birthDate).toLocaleDateString("id-ID"),
          alamat: d.alamat,
          ktpUrl: d.ktpUrl,
          selfieUrl: d.selfieUrl,
          watermarkText: d.watermarkText,
          submittedAt: new Date(d.submittedAt).toLocaleString("id-ID"),
          status: (d.status === "VERIFIED"
            ? "VERIFIED"
            : d.status === "REJECTED" || d.status === "SUSPENDED"
            ? "REJECTED"
            : "PENDING") as "VERIFIED" | "PENDING" | "REJECTED",
          alasanPenolakan: d.alasanPenolakan || undefined,
        }));
        setKycList(mapped);
      }
    } catch (e) {
      console.warn("Load DB KYC error:", e);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadKycFromDb();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadKycFromDb]);

  const handleApprove = async (item: KycSubmission) => {
    setErrorMsg(null);
    const res = await approveKycServerAction(item.id);
    if (!res.success) {
      setErrorMsg(res.message || "Gagal menyetujui e-KYC di basis data.");
      return;
    }

    if (previewKyc?.id === item.id) setPreviewKyc(null);
    setNotif(res.message);
    await loadKycFromDb();
  };

  const handleReject = async () => {
    if (!selectedKyc) return;
    setErrorMsg(null);
    const res = await rejectKycServerAction(selectedKyc.id, rejectReason);
    if (!res.success) {
      setErrorMsg(res.message || "Gagal menolak e-KYC di basis data.");
      return;
    }

    setShowRejectModal(false);
    if (previewKyc?.id === selectedKyc.id) setPreviewKyc(null);
    setRejectReason("");
    setNotif(
      `Pengajuan e-KYC ${selectedKyc.namaLengkap} ditolak (Status REJECTED tersimpan permanen di PostgreSQL).`
    );
    await loadKycFromDb();
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Konsol Admin", href: "/admin" },
            { label: "Verifikasi Visual e-KYC" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Antrean Verifikasi Dokumen Visual Pasien (e-KYC)
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Menilai keaslian dokumen KTP fisik ber-watermark dan swafoto wajah pemegang KTP (Liveness
          Check) guna mencegah akun fiktif atau pencurian identitas.
        </p>
      </div>

      {notif && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold"
        >
          {notif}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs font-bold"
        >
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900">
            Daftar Berkas Pendaftaran e-KYC Pasien Baru
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {kycList.filter((k) => k.status === "PENDING").length} Menunggu Verifikasi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">Tanggal</th>
                <th className="p-4">Nama Lengkap</th>
                <th className="p-4">NIK</th>
                <th className="p-4">Alamat Domisili</th>
                <th className="p-4">Berkas Visual</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kycList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50">
                  <td className="p-4 text-slate-500">{item.submittedAt}</td>
                  <td className="p-4 font-bold text-slate-900">{item.namaLengkap}</td>
                  <td className="p-4 font-mono font-bold text-blue-700">{item.nik}</td>
                  <td className="p-4 text-slate-600 max-w-xs">{item.alamat}</td>
                  <td className="p-4">
                    <button
                      type="button"
                      onClick={() => setPreviewKyc(item)}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] border border-blue-200 cursor-pointer"
                    >
                      Tinjau KTP &amp; Selfie (UR-A06)
                    </button>
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                        item.status === "PENDING"
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : item.status === "VERIFIED"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                          : "bg-red-100 text-red-800 border-red-200"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {item.status === "PENDING" ? (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void handleApprove(item)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold uppercase transition cursor-pointer"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKyc(item);
                            setShowRejectModal(true);
                          }}
                          className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-xs font-bold uppercase transition cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-semibold italic">
                        {item.status === "VERIFIED"
                          ? "Disetujui"
                          : `Ditolak: ${item.alasanPenolakan || "-"}`}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <KycPreviewModal
        kyc={previewKyc}
        onClose={() => setPreviewKyc(null)}
        onApprove={(item) => void handleApprove(item)}
        onRequestReject={(item) => {
          setSelectedKyc(item);
          setShowRejectModal(true);
        }}
      />

      <VerificationRejectModal
        open={showRejectModal}
        title={`Tolak Pengajuan KYC: ${selectedKyc?.namaLengkap || ""}`}
        description="Berikan alasan penolakan agar pemohon dapat mengunggah ulang dokumen yang sah."
        placeholder="Contoh: Foto KTP buram atau swafoto tidak memegang KTP asli..."
        reason={rejectReason}
        onChangeReason={setRejectReason}
        onCancel={() => setShowRejectModal(false)}
        onConfirm={() => void handleReject()}
      />
    </div>
  );
}
