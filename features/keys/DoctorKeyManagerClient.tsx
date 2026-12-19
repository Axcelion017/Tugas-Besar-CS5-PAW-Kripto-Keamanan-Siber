"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getSigningKeyWorkspaceServerAction,
  generateDoctorSigningKeyServerAction,
  rotateDoctorSigningKeyServerAction,
  revokeDoctorSigningKeyServerAction,
  type PublicSigningKeyDTO,
} from "@/lib/actions/keys";
import { ConfirmModal } from "@/components/ui/Modal";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { IconShield } from "@/components/ui/Icons";

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-300",
  ROTATED: "bg-blue-100 text-blue-800 border-blue-200",
  REVOKED: "bg-amber-100 text-amber-900 border-amber-300",
  COMPROMISED: "bg-red-100 text-red-800 border-red-300",
};

export function DoctorKeyManagerClient() {
  const [keys, setKeys] = useState<PublicSigningKeyDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [rotateReason, setRotateReason] = useState("Rotasi berkala triwulanan sesuai kebijakan NIST SP 800-57");
  const [revokeReason, setRevokeReason] = useState("Perangkat stasiun kerja dokter diganti atau dicurigai akses tidak sah");
  const [revokeMode, setRevokeMode] = useState<"REVOKED" | "COMPROMISED">("COMPROMISED");
  const [targetRevokeKey, setTargetRevokeKey] = useState<PublicSigningKeyDTO | null>(null);
  const [showRotateConfirm, setShowRotateConfirm] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const loadKeys = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getSigningKeyWorkspaceServerAction();
      if (res.success) {
        setKeys(res.keys);
      } else if (res.message) {
        setToast({ msg: res.message, type: "error" });
      }
    } catch {
      setToast({ msg: "Gagal memuat daftar kunci tanda tangan digital.", type: "error" });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadKeys();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadKeys]);

  const activeKey = keys.find((k) => k.status === "ACTIVE") || null;

  const handleGenerateInitial = async () => {
    setIsBusy(true);
    try {
      const res = await generateDoctorSigningKeyServerAction();
      setToast({ msg: res.message, type: res.success ? "success" : "error" });
      if (res.success) await loadKeys();
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRotate = async () => {
    setShowRotateConfirm(false);
    setIsBusy(true);
    try {
      const res = await rotateDoctorSigningKeyServerAction({ reason: rotateReason });
      setToast({ msg: res.message, type: res.success ? "success" : "error" });
      if (res.success) await loadKeys();
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!targetRevokeKey) return;
    const keyId = targetRevokeKey.id;
    setTargetRevokeKey(null);
    setIsBusy(true);
    try {
      const res = await revokeDoctorSigningKeyServerAction({
        keyId,
        mode: revokeMode,
        reason: revokeReason,
      });
      setToast({ msg: res.message, type: res.success ? "success" : "error" });
      if (res.success) await loadKeys();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan Kunci Aktif */}
      <section className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <IconShield size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Status Kunci Penandatanganan Aktif (Ed25519 / RFC 8032)
              </h2>
              <p className="text-xs text-slate-600">
                Kunci privat disimpan terbungkus AES-256-GCM + HKDF + AAD di sisi server dan tidak pernah dikirim ke peramban.
              </p>
            </div>
          </div>

          {!activeKey ? (
            <button
              type="button"
              disabled={isBusy || isLoading}
              onClick={() => void handleGenerateInitial()}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              Bangkitkan Pasangan Kunci Ed25519
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowRotateConfirm(true)}
              className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              Rotasi ke Versi Berikutnya (v{activeKey.version + 1})
            </button>
          )}
        </div>

        {isLoading ? (
          <p className="text-xs text-slate-500 font-semibold py-4">
            Memuat registri kunci digital Ed25519 dari PostgreSQL...
          </p>
        ) : activeKey ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-slate-900">{activeKey.id}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border bg-emerald-100 text-emerald-800 border-emerald-300">
                  ACTIVE • v{activeKey.version}
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-700 break-all">
                SHA-256 Fingerprint: <strong>{activeKey.fingerprintSha256}</strong>
              </p>
              <p className="text-[11px] text-slate-600">
                Dokumen tertandatangani: <strong>{activeKey.signedRecordsCount}</strong> RME &bull;{" "}
                <strong>{activeKey.signedReferralsCount}</strong> Surat Rujukan
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div>
                <label
                  htmlFor="key-rotate-reason"
                  className="block text-[11px] font-black uppercase text-slate-600 mb-1"
                >
                  Alasan Rotasi Kunci Berikutnya
                </label>
                <input
                  id="key-rotate-reason"
                  type="text"
                  value={rotateReason}
                  onChange={(e) => setRotateReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Rotasi menandai kunci lama menjadi <strong>ROTATED</strong> agar seluruh RME dan rujukan historis sebelum waktu rotasi tetap sah diverifikasi.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
            Anda belum memiliki kunci tanda tangan Ed25519 berstatus ACTIVE. Bangkitkan kunci baru agar setiap RME dan Surat Rujukan yang Anda terbitkan memiliki bukti non-repudiation kriptografis.
          </div>
        )}
      </section>

      {/* Tabel Siklus Hidup & Pencabutan Kunci */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Riwayat &amp; Siklus Hidup Kunci Publik Ed25519 (Registri e-KYD)
            </h2>
            <p className="text-xs text-slate-500">
              Seluruh perubahan status dicatat ke SIEM (`KEY_GENERATED`, `KEY_ROTATED`, `KEY_REVOKED`).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="key-revoke-mode" className="font-bold text-slate-600">
              Mode Cabut:
            </label>
            <select
              id="key-revoke-mode"
              value={revokeMode}
              onChange={(e) => setRevokeMode(e.target.value as "REVOKED" | "COMPROMISED")}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="COMPROMISED">COMPROMISED (Insiden Kompromi)</option>
              <option value="REVOKED">REVOKED (Cabut Administratif)</option>
            </select>
          </div>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-100">
          <label
            htmlFor="key-revoke-reason"
            className="block text-[11px] font-black uppercase text-slate-600 mb-1"
          >
            Alasan Pencabutan / Laporan Kompromi Kunci (Wajib minimal 8 karakter)
          </label>
          <input
            id="key-revoke-reason"
            type="text"
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">ID Kunci &amp; Versi</th>
                <th className="p-4">SHA-256 Fingerprint</th>
                <th className="p-4">Status</th>
                <th className="p-4">Dokumen</th>
                <th className="p-4">Dibuat</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Belum ada kunci Ed25519 tercatat.
                  </td>
                </tr>
              ) : (
                keys.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="p-4">
                      <p className="font-mono font-bold text-slate-900">{item.id}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.algorithm} &bull; Versi {item.version}
                      </p>
                    </td>
                    <td className="p-4 font-mono text-[11px] text-slate-700">
                      {item.fingerprintShort}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                          STATUS_BADGE[item.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.revokeReason && (
                        <p className="text-[10px] text-red-700 mt-1 max-w-xs">{item.revokeReason}</p>
                      )}
                    </td>
                    <td className="p-4 font-semibold text-slate-700">
                      {item.signedRecordsCount} RME / {item.signedReferralsCount} Rujukan
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString("id-ID")}
                    </td>
                    <td className="p-4 text-right">
                      {item.status === "ACTIVE" || item.status === "ROTATED" ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setTargetRevokeKey(item)}
                          className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg text-[11px] font-black uppercase cursor-pointer"
                        >
                          Cabut ({revokeMode})
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Final</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        isOpen={showRotateConfirm}
        onClose={() => setShowRotateConfirm(false)}
        onConfirm={() => void handleConfirmRotate()}
        title="Konfirmasi Rotasi Kunci Ed25519"
        description="Kunci aktif saat ini akan ditandai ROTATED (tanda tangan historis tetap valid) dan pasangan kunci Ed25519 baru akan segera aktif untuk RME & rujukan berikutnya."
        confirmLabel="Ya, Rotasi Kunci"
        tone="warning"
      />

      <ConfirmModal
        isOpen={Boolean(targetRevokeKey)}
        onClose={() => setTargetRevokeKey(null)}
        onConfirm={() => void handleConfirmRevoke()}
        title={`Konfirmasi Pencabutan Kunci (${revokeMode})`}
        description={`Kunci ${targetRevokeKey?.id || ""} akan diubah menjadi ${revokeMode} dan tidak lagi diterima untuk penandatanganan baru. Kejadian ini akan memicu alarm SIEM.`}
        confirmLabel="Konfirmasi Cabut Kunci"
        tone="danger"
      />

      <ToastBanner
        message={toast?.msg || null}
        type={toast?.type || "success"}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
