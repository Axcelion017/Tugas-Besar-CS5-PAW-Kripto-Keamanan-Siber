"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getFaskesListServerAction } from "@/lib/actions/faskes";
import {
  getReferralsServerAction,
  createReferralServerAction,
  updateReferralStatusServerAction,
  type SerializedReferral,
} from "@/lib/actions/referral";
import { Modal } from "@/components/ui/Modal";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { SignatureVerificationBadge } from "@/components/clinical/SignatureVerificationBadge";

interface FaskesOpt {
  id: string;
  nama: string;
  tipe: string;
  status: string;
}

export default function StafRujukanAdminPage() {
  const [referrals, setReferrals] = useState<SerializedReferral[]>([]);
  const [faskesOptions, setFaskesOptions] = useState<FaskesOpt[]>([]);
  const [activeTab, setActiveTab] = useState<"keluar" | "masuk">("keluar");
  const [isLoading, setIsLoading] = useState(true);
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inNik, setInNik] = useState("");
  const [inAsalFaskesId, setInAsalFaskesId] = useState("");
  const [inPoli, setInPoli] = useState("Poli Penyakit Dalam");
  const [inDiagnosa, setInDiagnosa] = useState("");
  const [showInModal, setShowInModal] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [refRes, faskesRes] = await Promise.all([
        getReferralsServerAction("all"),
        getFaskesListServerAction(),
      ]);
      if (refRes.success) {
        setReferrals(refRes.data);
      }
      if (faskesRes.success && Array.isArray(faskesRes.data)) {
        const list = (faskesRes.data as unknown as FaskesOpt[]).filter(
          (f) => f.status !== "QUARANTINED"
        );
        setFaskesOptions(list);
        const nonDefault = list.find((f) => f.id !== "FAS-01") || list[0];
        if (nonDefault) setInAsalFaskesId((prev) => prev || nonDefault.id);
      }
    } catch {
      setErrorMsg("Gagal memuat data rujukan dari PostgreSQL.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleCreateIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!inNik || !inAsalFaskesId) return;

    const createRes = await createReferralServerAction({
      patientId: inNik,
      sourceFaskesId: inAsalFaskesId,
      targetFaskesId: "FAS-01",
      targetSpecialty: inPoli,
      urgency: "MENDESAK",
      clinicalSummary:
        inDiagnosa.trim().length >= 10
          ? inDiagnosa.trim()
          : `Rujukan masuk ke ${inPoli} untuk evaluasi lanjutan pasien NIK ${inNik}.`,
      validDays: 30,
    });

    if (!createRes.success) {
      setErrorMsg(createRes.message || "Gagal mendaftarkan rujukan masuk.");
      return;
    }

    const createdId = (createRes.data as { id?: string } | undefined)?.id;
    if (createdId) {
      await updateReferralStatusServerAction(createdId, {
        status: "ACCEPTED",
        notes: "Diterima oleh Staf Admisi & diarahkan ke loket triase.",
        createTriageAppointment: true,
      });
    }

    setShowInModal(false);
    setInNik("");
    setInDiagnosa("");
    setActiveTab("masuk");
    setNotif(createRes.message || "Rujukan masuk berhasil dicatat ke PostgreSQL.");
    await loadData();
  };

  const handleAcceptReferral = async (referralId: string) => {
    setErrorMsg(null);
    const res = await updateReferralStatusServerAction(referralId, {
      status: "ACCEPTED",
      notes: "Rujukan diterima di loket admisi dan antrean triase diterbitkan.",
      createTriageAppointment: true,
    });
    if (!res.success) {
      setErrorMsg(res.message || "Gagal menerima rujukan.");
      return;
    }
    setNotif(res.message || "Rujukan diterima.");
    await loadData();
  };

  const incomingReferrals = referrals.filter((r) => r.targetFaskesId === "FAS-01");
  const outgoingReferrals = referrals.filter((r) => r.sourceFaskesId === "FAS-01");
  const displayedReferrals = activeTab === "keluar" ? outgoingReferrals : incomingReferrals;

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Meja Staf Nakes", href: "/staf" },
            { label: "Administrasi Rujukan" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Pengelolaan Surat Rujukan Berjenjang (Masuk &amp; Keluar)
        </h1>
        <p className="text-xs text-slate-600 font-medium">
          Seluruh tiket rujukan lintas faskes tersimpan persisten di PostgreSQL beserta izin akses rekam medis otomatis.
        </p>
      </div>

      {notif && (
        <div role="status" className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
          {notif}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("keluar")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === "keluar"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 hover:bg-slate-200 text-slate-700"
            }`}
          >
            Rujukan Keluar ({outgoingReferrals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("masuk")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === "masuk"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 hover:bg-slate-200 text-slate-700"
            }`}
          >
            Rujukan Masuk ({incomingReferrals.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowInModal(true)}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase rounded-xl shadow-sm transition cursor-pointer"
        >
          + Terima Pasien Rujukan Masuk
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900">
            {activeTab === "keluar"
              ? "Daftar Berkas Rujukan Keluar Faskes"
              : "Daftar Pasien Rujukan Masuk dari Faskes Lain"}
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {displayedReferrals.length} Berkas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-black tracking-wider">
              <tr>
                <th className="p-4">No. Tiket</th>
                <th className="p-4">Pasien</th>
                <th className="p-4">Asal → Tujuan</th>
                <th className="p-4">Ringkasan Klinis</th>
                <th className="p-4">Urgensi</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Memuat data rujukan dari PostgreSQL...
                  </td>
                </tr>
              ) : displayedReferrals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Belum ada berkas rujukan pada kategori ini.
                  </td>
                </tr>
              ) : (
                displayedReferrals.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/50 transition">
                    <td className="p-4 font-mono font-bold text-slate-900">{r.id}</td>
                    <td className="p-4">
                      <p className="font-bold text-slate-900">{r.patientName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{r.patientNik}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-800">
                        {r.sourceFaskesName} → {r.targetFaskesName}
                      </p>
                      <p className="text-[11px] text-slate-500">{r.targetSpecialty}</p>
                    </td>
                    <td className="p-4 text-slate-600 max-w-sm space-y-1.5">
                      <p>{r.clinicalSummary}</p>
                      <SignatureVerificationBadge
                        artifactType="REFERRAL"
                        artifactId={r.id}
                        hasSignature={Boolean(r.signatureHex)}
                        signingKeyId={r.signingKeyId}
                        signatureAlgorithm={r.signatureAlgorithm}
                        signedAt={r.signedAt}
                        compact
                      />
                    </td>
                    <td className="p-4 font-bold text-slate-700">{r.urgency}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                          r.status === "CANCELLED"
                            ? "bg-red-100 text-red-800 border-red-200"
                            : r.status === "ACCEPTED" || r.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                            : "bg-blue-100 text-blue-800 border-blue-200"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {activeTab === "masuk" && r.status === "ISSUED" ? (
                        <button
                          type="button"
                          onClick={() => void handleAcceptReferral(r.id)}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold rounded-lg uppercase cursor-pointer"
                        >
                          Terima &amp; Triase
                        </button>
                      ) : (
                        <Link
                          href="/staf/assign-dpjp"
                          className="px-3 py-1.5 bg-slate-900 hover:bg-black text-white text-[11px] font-bold rounded-lg uppercase"
                        >
                          Arahkan Poli
                        </Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showInModal}
        onClose={() => setShowInModal(false)}
        title="Penerimaan Pasien Rujukan Masuk"
      >
        <form onSubmit={handleCreateIncoming} className="space-y-4">
          <div>
            <label htmlFor="staf-ref-nik" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              NIK atau ID Pasien Terdaftar *
            </label>
            <input
              id="staf-ref-nik"
              type="text"
              required
              value={inNik}
              onChange={(e) => setInNik(e.target.value.trim())}
              placeholder="Contoh: 3171012304800001 atau P-101"
              className="w-full px-4 py-2 border border-slate-300 rounded-xl font-mono text-sm"
            />
          </div>

          <div>
            <label htmlFor="staf-ref-asal" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Fasilitas Kesehatan Asal Perujuk *
            </label>
            <select
              id="staf-ref-asal"
              value={inAsalFaskesId}
              onChange={(e) => setInAsalFaskesId(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm bg-white"
            >
              {faskesOptions
                .filter((f) => f.id !== "FAS-01")
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nama} ({f.tipe})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="staf-ref-poli" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Poli Spesialis yang Dituju *
            </label>
            <select
              id="staf-ref-poli"
              value={inPoli}
              onChange={(e) => setInPoli(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
            >
              <option value="Poli Penyakit Dalam">Poli Penyakit Dalam</option>
              <option value="Poli Kardiologi (Jantung)">Poli Kardiologi (Jantung)</option>
              <option value="Poli Bedah Umum">Poli Bedah Umum</option>
              <option value="Poli Anak">Poli Anak</option>
            </select>
          </div>

          <div>
            <label htmlFor="staf-ref-diagnosa" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Ringkasan Klinis &amp; Diagnosa Sementara *
            </label>
            <textarea
              id="staf-ref-diagnosa"
              rows={3}
              required
              minLength={10}
              value={inDiagnosa}
              onChange={(e) => setInDiagnosa(e.target.value)}
              placeholder="Contoh: Hipertensi urgensi dengan kebutuhan evaluasi kardiologi lanjutan."
              className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button
              type="button"
              onClick={() => setShowInModal(false)}
              className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Terima Rujukan &amp; Daftarkan Antrean
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
