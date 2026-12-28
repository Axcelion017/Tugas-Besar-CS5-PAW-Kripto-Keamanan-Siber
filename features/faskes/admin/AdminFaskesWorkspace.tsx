"use client";

import React, { useState, useEffect, useCallback } from "react";
import type { Faskes } from "@/lib/types";
import {
  getFaskesListServerAction,
  toggleFaskesKillSwitchServerAction,
} from "@/lib/actions/faskes";
import { createFaskesServerAction } from "@/lib/actions/admin";
import { ConfirmModal } from "@/components/ui/Modal";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { formatFaskesType } from "../components/faskes-formatters";
import { AdminFaskesTable } from "./AdminFaskesTable";

interface RawFaskesRow {
  id: string;
  kodeFaskes: string;
  nama: string;
  tipe: string;
  alamat: string;
  kota: string;
  kontak: string;
  spesialisasiList: string[];
  kategoriPenyakit: string[];
  status: "ACTIVE" | "QUARANTINED";
}

export function AdminFaskesWorkspace() {
  const [faskesList, setFaskesList] = useState<Faskes[]>([]);
  const [namaBaru, setNamaBaru] = useState("");
  const [tipeBaru, setTipeBaru] = useState<"Rumah Sakit" | "Klinik Pratama" | "Puskesmas">(
    "Rumah Sakit"
  );
  const [kotaBaru, setKotaBaru] = useState("Yogyakarta");
  const [alamatBaru, setAlamatBaru] = useState("");
  const [kontakBaru, setKontakBaru] = useState("");
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingToggleFaskes, setPendingToggleFaskes] = useState<Faskes | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const loadFaskesFromDb = useCallback(async () => {
    try {
      const res = await getFaskesListServerAction();
      if (res.success && Array.isArray(res.data)) {
        const mapped: Faskes[] = (res.data as unknown as RawFaskesRow[]).map((f) => ({
          ...f,
          tipe: formatFaskesType(f.tipe),
        }));
        setFaskesList(mapped);
      }
    } catch (err) {
      console.warn("Load DB Faskes error:", err);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFaskesFromDb();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFaskesFromDb]);

  const handleToggleQuarantine = (faskes: Faskes) => {
    setErrorMsg(null);
    setPendingToggleFaskes(faskes);
  };

  const confirmToggleQuarantine = async () => {
    if (!pendingToggleFaskes || isToggling) return;
    const faskes = pendingToggleFaskes;
    const isQuarantining = faskes.status === "ACTIVE";
    setIsToggling(true);
    try {
      const res = await toggleFaskesKillSwitchServerAction(
        faskes.id,
        isQuarantining ? "QUARANTINED" : "ACTIVE"
      );
      if (!res.success) {
        setErrorMsg(res.message || "Gagal mengubah status Kill-Switch faskes.");
        return;
      }

      setNotif(
        `Status Faskes ${faskes.nama} berhasil diubah menjadi ${
          isQuarantining ? "QUARANTINED (Terisolasi)" : "ACTIVE (Normal)"
        } di PostgreSQL.`
      );
      await loadFaskesFromDb();
    } finally {
      setIsToggling(false);
      setPendingToggleFaskes(null);
    }
  };

  const handleAddFaskes = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!namaBaru.trim()) return;

    const res = await createFaskesServerAction({
      nama: namaBaru,
      tipe: tipeBaru,
      kota: kotaBaru,
      alamat: alamatBaru,
      kontak: kontakBaru,
    });

    if (!res.success) {
      setErrorMsg(res.message || "Gagal mendaftarkan faskes baru.");
      return;
    }

    setNamaBaru("");
    setAlamatBaru("");
    setKontakBaru("");
    setNotif(res.message || "Faskes berhasil didaftarkan ke PostgreSQL.");
    await loadFaskesFromDb();
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Konsol Admin", href: "/admin" },
            { label: "Master Faskes & Kill-Switch" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Master Fasilitas Kesehatan &amp; Ransomware Kill-Switch
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Pengendalian jaringan faskes terintegrasi. Dilengkapi saklar darurat (Kill-Switch) untuk
          mengisolasi klinik/RS yang terinfeksi malware agar tidak melumpuhkan server pusat.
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

      <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-black text-slate-900">
          Registrasi Fasilitas Kesehatan Resmi Baru
        </h2>

        <form onSubmit={handleAddFaskes} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="admin-faskes-nama"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Nama Fasilitas Kesehatan *
            </label>
            <input
              id="admin-faskes-nama"
              type="text"
              required
              value={namaBaru}
              onChange={(e) => setNamaBaru(e.target.value)}
              placeholder="Contoh: RS Bethesda Yogyakarta"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-faskes-tipe"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Tipe Fasilitas
            </label>
            <select
              id="admin-faskes-tipe"
              value={tipeBaru}
              onChange={(e) =>
                setTipeBaru(e.target.value as "Rumah Sakit" | "Klinik Pratama" | "Puskesmas")
              }
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm bg-white"
            >
              <option value="Rumah Sakit">Rumah Sakit</option>
              <option value="Klinik Pratama">Klinik Pratama</option>
              <option value="Puskesmas">Puskesmas</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-faskes-kota"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Kota / Kabupaten
            </label>
            <input
              id="admin-faskes-kota"
              type="text"
              required
              value={kotaBaru}
              onChange={(e) => setKotaBaru(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="admin-faskes-alamat"
              className="block text-xs font-bold text-slate-600 uppercase mb-1"
            >
              Alamat Lengkap
            </label>
            <input
              id="admin-faskes-alamat"
              type="text"
              value={alamatBaru}
              onChange={(e) => setAlamatBaru(e.target.value)}
              placeholder="Jl. Jend. Sudirman No. 70"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer"
            >
              Daftarkan Faskes
            </button>
          </div>
        </form>
      </div>

      <AdminFaskesTable faskesList={faskesList} onToggleQuarantine={handleToggleQuarantine} />

      <ConfirmModal
        isOpen={Boolean(pendingToggleFaskes)}
        onClose={() => setPendingToggleFaskes(null)}
        onConfirm={() => void confirmToggleQuarantine()}
        title={
          pendingToggleFaskes?.status === "ACTIVE"
            ? `Aktifkan Kill-Switch Karantina — ${pendingToggleFaskes.nama}?`
            : `Pulihkan Koneksi Faskes — ${pendingToggleFaskes?.nama || ""}?`
        }
        description={
          pendingToggleFaskes?.status === "ACTIVE"
            ? "Seluruh jalur booking dan penulisan RME faskes ini akan segera dibekukan di server untuk mengisolasi potensi ransomware."
            : "Koneksi layanan pendaftaran dan penulisan RME faskes ke server pusat akan diaktifkan kembali."
        }
        confirmLabel={
          pendingToggleFaskes?.status === "ACTIVE" ? "Ya, Isolasi Faskes" : "Ya, Pulihkan Faskes"
        }
        tone={pendingToggleFaskes?.status === "ACTIVE" ? "danger" : "default"}
        isBusy={isToggling}
      />

      <ToastBanner
        message={errorMsg || notif}
        type={errorMsg ? "error" : "success"}
        onDismiss={() => {
          setErrorMsg(null);
          setNotif(null);
        }}
      />
    </div>
  );
}
