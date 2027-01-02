"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import type { KydSubmission } from "@/lib/types";
import {
  getKydSubmissionsServerAction,
  approveKydServerAction,
  rejectKydServerAction,
} from "@/lib/actions/admin";
import {
  getSigningKeyWorkspaceServerAction,
  type PublicSigningKeyDTO,
} from "@/lib/actions/keys";
import { Ed25519KeyRegistryTable } from "./Ed25519KeyRegistryTable";
import { VerificationRejectModal } from "./VerificationRejectModal";

export function KydVerificationWorkspace() {
  const [kydList, setKydList] = useState<KydSubmission[]>([]);
  const [publicKeys, setPublicKeys] = useState<PublicSigningKeyDTO[]>([]);
  const [selectedKyd, setSelectedKyd] = useState<KydSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadKydFromDb = useCallback(async () => {
    try {
      const [res, keyRes] = await Promise.all([
        getKydSubmissionsServerAction(),
        getSigningKeyWorkspaceServerAction(),
      ]);
      if (res.success && Array.isArray(res.data)) {
        setKydList(res.data as unknown as KydSubmission[]);
      }
      if (keyRes.success) {
        setPublicKeys(keyRes.keys);
      }
    } catch (err) {
      console.warn("Load DB KYD error:", err);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadKydFromDb();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadKydFromDb]);

  const handleApprove = async (item: KydSubmission) => {
    setErrorMsg(null);
    const res = await approveKydServerAction(item.id);
    if (!res.success) {
      setErrorMsg(res.message || "Gagal menyetujui kredensial dokter.");
      return;
    }
    setNotif(res.message);
    await loadKydFromDb();
  };

  const handleReject = async () => {
    if (!selectedKyd) return;
    setErrorMsg(null);
    const res = await rejectKydServerAction(selectedKyd.id, rejectReason);
    if (!res.success) {
      setErrorMsg(res.message || "Gagal menolak kredensial dokter.");
      return;
    }
    setShowRejectModal(false);
    setRejectReason("");
    setNotif(res.message);
    await loadKydFromDb();
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Konsol Admin", href: "/admin" },
            { label: "Verifikasi Lisensi e-KYD" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Antrean Verifikasi Kredensial Dokter &amp; Perawat (KYD - STR &amp; SIP)
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Mencegah penyusupan akun dokter gadungan ke dalam sistem RME Nasional.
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
            Daftar Berkas Kredensial Medis Menunggu Persetujuan
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {kydList.filter((k) => k.status === "PENDING").length} Menunggu
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">Tanggal Pengajuan</th>
                <th className="p-4">Nama &amp; Gelar Nakes</th>
                <th className="p-4">Nomor STR (Konsil)</th>
                <th className="p-4">Nomor SIP (Dinkes)</th>
                <th className="p-4">Spesialisasi &amp; Faskes</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kydList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50">
                  <td className="p-4 text-slate-500">{item.submittedAt}</td>
                  <td className="p-4 font-bold text-slate-900">{item.namaLengkap}</td>
                  <td className="p-4 font-mono font-bold text-purple-700">{item.strNumber}</td>
                  <td className="p-4 font-mono text-slate-600">{item.sipNumber}</td>
                  <td className="p-4">
                    <span className="font-semibold text-slate-800">{item.spesialisasi}</span>
                    <span className="block text-[11px] text-slate-500">{item.faskesNama}</span>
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
                          Validasi STR
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKyd(item);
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
                          ? "Lisensi Sah"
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

      <Ed25519KeyRegistryTable publicKeys={publicKeys} />

      <VerificationRejectModal
        open={showRejectModal}
        title={`Tolak Kredensial: ${selectedKyd?.namaLengkap || ""}`}
        description="Berikan alasan penolakan (misal: STR telah kedaluwarsa atau nama tidak cocok)."
        placeholder="Contoh: Nomor STR tidak tercatat di pangkalan data KKI..."
        reason={rejectReason}
        onChangeReason={setRejectReason}
        onCancel={() => setShowRejectModal(false)}
        onConfirm={() => void handleReject()}
      />
    </div>
  );
}
