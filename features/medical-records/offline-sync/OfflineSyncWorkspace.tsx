"use client";

import React from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { useOfflineSync } from "./useOfflineSync";

export function OfflineSyncWorkspace() {
  const s = useOfflineSync();

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Stasiun Nakes", href: "/nakes" },
            { label: "Sinkronisasi Offline PWA" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Pengelolaan Antrean Sinkronisasi Offline (IndexedDB & REST Sync)
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Seluruh berkas luring disimpan terenkripsi AES-256-GCM + HMAC-SHA256 pada{" "}
          <code className="font-mono font-bold text-slate-700">IndexedDB (resilio_offline_db)</code>{" "}
          dan disinkronkan ke PostgreSQL melalui{" "}
          <code className="font-mono font-bold text-slate-700">POST /api/sync/outbox</code>.
        </p>
      </div>

      {s.notice && (
        <div
          role={s.notice.type === "err" ? "alert" : "status"}
          className={`p-4 rounded-2xl border text-xs font-bold ${
            s.notice.type === "err"
              ? "bg-red-50 border-red-300 text-red-900"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {s.notice.text}
        </div>
      )}

      <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-500">
              Antrean Berkas Medis Lokal (IndexedDB: offline_clinical_outbox)
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-slate-900">{s.queue.length}</span>
              <span className="text-xs font-bold text-slate-500">Berkas Menunggu Sinkron</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void s.handleSyncNow()}
              disabled={s.isSyncing || s.queue.length === 0}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer disabled:bg-slate-300"
            >
              {s.isSyncing ? "Menyinkronkan ke PostgreSQL..." : "Sinkronkan ke Server Pusat"}
            </button>
            <button
              type="button"
              onClick={() => void s.handleCreateEncryptedOfflineSample()}
              disabled={s.isSimulating}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold uppercase transition cursor-pointer disabled:opacity-50"
            >
              {s.isSimulating ? "Mengenkripsi..." : "+ Buat Berkas Offline Terenkripsi"}
            </button>
            {s.queue.length > 0 && (
              <button
                type="button"
                onClick={() => void s.handleClearQueue()}
                className="px-3 py-2.5 text-xs text-red-600 font-bold hover:underline cursor-pointer"
              >
                Kosongkan
              </button>
            )}
          </div>
        </div>

        {s.syncLogs.length > 0 && (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs font-mono">
            <p className="font-bold text-slate-700 font-sans">Hasil Validasi Protokol Sinkron:</p>
            {s.syncLogs.map((l, i) => (
              <p
                key={i}
                className={l.includes("[SUKSES]") ? "text-emerald-700" : "text-red-700 font-bold"}
              >
                {l}
              </p>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900">
            Daftar Berkas Terenkripsi dalam IndexedDB Lokal
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            Enkripsi AEAD + HKDF + HMAC Aktif
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">ID Berkas</th>
                <th className="p-4">Pasien</th>
                <th className="p-4">Diagnosis (ICD-10)</th>
                <th className="p-4">IV 96-Bit & Digest HMAC</th>
                <th className="p-4">Waktu Dibuat Offline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {s.queue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500 font-sans text-xs">
                    Semua berkas telah tersinkronisasi penuh dengan PostgreSQL.
                  </td>
                </tr>
              ) : (
                s.queue.map((item) => (
                  <tr key={item.recordId} className="hover:bg-slate-50/50">
                    <td className="p-4 font-bold text-slate-900">{item.recordId}</td>
                    <td className="p-4 font-sans font-bold text-slate-800">
                      {item.patientName || item.patientId}
                    </td>
                    <td className="p-4 font-sans text-slate-600">
                      {item.diagnosisShort} ({item.primaryIcd10})
                    </td>
                    <td className="p-4 text-emerald-700">
                      <span className="block text-[10px] text-slate-500">IV: {item.ivHex}</span>
                      <span>HMAC: {item.hmacDigest.slice(0, 20)}...</span>
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(item.clientCreatedAt).toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
