"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { getUserSession } from "@/lib/auth/auth";
import type { Patient } from "@/lib/types";
import { getCachedPatients, saveCachedPatients } from "@/lib/storage/indexedDb";
import {
  getDoctorPatientListServerAction,
  lookupPatientByNikServerAction,
  executeBreakGlassServerAction,
} from "@/lib/actions/clinical";
import {
  PRIORITY_RANK,
  type DoctorPatientItem,
  type DoctorPatientStats,
} from "./types";
import { BreakGlassPanel } from "./BreakGlassPanel";
import { PatientLookupKpiCards } from "./PatientLookupKpiCards";
import { PatientLookupTable } from "./PatientLookupTable";

export function PatientLookupWorkspace() {
  const router = useRouter();
  const [patients, setPatients] = useState<DoctorPatientItem[]>([]);
  const [stats, setStats] = useState<DoctorPatientStats>({
    totalPatients: 0,
    totalAntrean: 0,
    unsignedCount: 0,
    signedCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNSIGNED" | "SIGNED" | "IN_QUEUE">("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | "MERAH" | "KUNING" | "HIJAU">("ALL");

  const [showManualNikSearch, setShowManualNikSearch] = useState(false);
  const [nikSearch, setNikSearch] = useState("");
  const [searchResult, setSearchResult] = useState<Patient | null>(null);
  const [accessDenied, setAccessDenied] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [targetPatientBlocked, setTargetPatientBlocked] = useState<Patient | null>(null);
  const [showBreakGlassModal, setShowBreakGlassModal] = useState(false);
  const [breakGlassReason, setBreakGlassReason] = useState(
    "Pasien Tidak Sadarkan Diri / Koma di IGD"
  );
  const [notif, setNotif] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setIsLoading(true);
      const session = getUserSession();
      if (!session?.id) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const res = await getDoctorPatientListServerAction(session.id);
        if (active && res.success) {
          setPatients(res.patients);
          setStats(res.stats);
          if (res.patients.length > 0) {
            void saveCachedPatients(
              res.patients.map((p) => ({
                patientId: p.id,
                nik: p.nik,
                name: p.name,
                mrn: p.mrn,
                gender: p.gender,
                bloodType: p.bloodType,
                birthDate: p.birthDate,
                allergies: p.allergies,
                phone: p.phone,
                cachedAt: new Date().toISOString(),
              }))
            );
          }
          setIsLoading(false);
          return;
        }
      } catch (err) {
        console.warn("Failed fetching from DB, falling back to IndexedDB offline cache:", err);
      }

      const cachedList = await getCachedPatients();
      if (!active) return;
      const mapped: DoctorPatientItem[] = cachedList.map((p) => ({
        id: p.patientId,
        nik: p.nik,
        name: p.name,
        mrn: p.mrn,
        gender: p.gender,
        bloodType: p.bloodType,
        birthDate: p.birthDate || null,
        allergies: p.allergies || [],
        phone: p.phone || "-",
        totalVisits: 0,
        latestVisitDate: "Cache Luring IndexedDB",
        latestDiagnosis: "Mode Luring — Data Tersimpan Lokal",
        documentStatus: "SIGNED",
        queueStatus: "IDLE",
        activeAppointmentId: null,
        hasAccessGrant: true,
        recordsCount: 0,
      }));

      setPatients(mapped);
      setStats({
        totalPatients: mapped.length,
        totalAntrean: 0,
        unsignedCount: 0,
        signedCount: mapped.length,
      });
      setIsLoading(false);
    }

    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const priorityCounts = {
    MERAH: patients.filter((p) => (p.triaseLevel || "HIJAU") === "MERAH").length,
    KUNING: patients.filter((p) => (p.triaseLevel || "HIJAU") === "KUNING").length,
    HIJAU: patients.filter((p) => (p.triaseLevel || "HIJAU") === "HIJAU").length,
  };

  const filteredPatients = patients
    .filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        p.name.toLowerCase().includes(q) ||
        p.nik.includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.latestDiagnosis.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      const triase = p.triaseLevel || "HIJAU";
      if (priorityFilter !== "ALL" && triase !== priorityFilter) return false;
      if (statusFilter === "UNSIGNED") return p.documentStatus === "UNSIGNED";
      if (statusFilter === "SIGNED") return p.documentStatus === "SIGNED";
      if (statusFilter === "IN_QUEUE") return p.queueStatus === "IN_QUEUE";
      return true;
    })
    .sort((a, b) => PRIORITY_RANK[a.triaseLevel || "HIJAU"] - PRIORITY_RANK[b.triaseLevel || "HIJAU"]);

  const handleManualNikSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setHasSearched(true);
    setAccessDenied(false);
    setSearchResult(null);
    setTargetPatientBlocked(null);

    const cleanNik = nikSearch.trim();
    const session = getUserSession();
    if (!session?.id) {
      setNotif("Sesi dokter tidak ditemukan. Silakan masuk ulang untuk mencari pasien.");
      return;
    }

    try {
      const res = await lookupPatientByNikServerAction(cleanNik, session.id);
      if (res.success && res.patient) {
        const p = res.patient;
        const targetPatient: Patient = {
          id: p.id,
          nik: p.nik,
          name: p.name,
          mrn: p.mrn,
          age: 35,
          gender: (p.gender as "L" | "P") || "L",
          bloodType: p.bloodType || "O+",
          lastVisit: "Hari ini",
          hasAccess: Boolean(res.accessAllowed),
          statusKyc: "VERIFIED",
          allergies: p.allergies || [],
          emergencyContact: {
            name: "Keluarga Terdaftar",
            relation: "Keluarga",
            phone: p.phone || "-",
          },
          encryptionKeyHex: p.encryptionKeyHex || "",
        };

        if (!res.accessAllowed) {
          setAccessDenied(true);
          setTargetPatientBlocked(targetPatient);
        } else {
          setSearchResult(targetPatient);
        }
      }
    } catch {
      setNotif("Gagal menghubungi server pencarian pasien (PostgreSQL). Pastikan jaringan aktif.");
    }
  };

  const handleExecuteBreakGlass = async () => {
    if (!targetPatientBlocked) return;
    const session = getUserSession();
    if (!session?.id) {
      setNotif("Sesi dokter tidak valid. Silakan masuk kembali sebelum mengaktifkan Break-Glass.");
      return;
    }

    try {
      await executeBreakGlassServerAction({
        patientId: targetPatientBlocked.id,
        doctorId: session.id,
        reason: breakGlassReason,
      });
    } catch (err) {
      console.warn("Break Glass Server Action error:", err);
      setNotif("Gagal mencatat protokol Break-Glass ke server. Coba lagi saat koneksi pulih.");
      return;
    }

    setShowBreakGlassModal(false);
    setAccessDenied(false);
    setSearchResult(targetPatientBlocked);
    setNotif(
      `AKSES DARURAT BREAK-GLASS AKTIF: Anda berhasil membuka rekam medis darurat ${targetPatientBlocked.name}. Tindakan ini telah dicatat ke audit trail SIEM Kemenkes.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Stasiun Nakes", href: "/nakes" },
              { label: "Daftar Pasien & Rekam Medis" },
            ]}
          />
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-1">
            Daftar Pasien & Status Rekam Medis
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Kelola seluruh pasien terdaftar, pantau antrean aktif, serta periksa kelengkapan dan
            status pengesahan dokumen SOAP.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowManualNikSearch(!showManualNikSearch)}
          className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer self-start md:self-auto"
        >
          {showManualNikSearch ? "Tutup Pencarian NIK Manual" : "Pencarian NIK / Break-Glass IGD"}
        </button>
      </div>

      {notif && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
          {notif}
        </div>
      )}

      <PatientLookupKpiCards stats={stats} />

      <BreakGlassPanel
        showManualNikSearch={showManualNikSearch}
        nikSearch={nikSearch}
        hasSearched={hasSearched}
        accessDenied={accessDenied}
        searchResult={searchResult}
        showBreakGlassModal={showBreakGlassModal}
        breakGlassReason={breakGlassReason}
        onCloseManualSearch={() => setShowManualNikSearch(false)}
        onNikSearchChange={setNikSearch}
        onSearchSubmit={handleManualNikSearch}
        onOpenBreakGlassModal={() => setShowBreakGlassModal(true)}
        onCloseBreakGlassModal={() => setShowBreakGlassModal(false)}
        onBreakGlassReasonChange={setBreakGlassReason}
        onExecuteBreakGlass={() => void handleExecuteBreakGlass()}
      />

      <PatientLookupTable
        isLoading={isLoading}
        totalPatients={patients.length}
        stats={stats}
        filteredPatients={filteredPatients}
        priorityCounts={priorityCounts}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        priorityFilter={priorityFilter}
        onSearchChange={setSearchQuery}
        onStatusFilterChange={setStatusFilter}
        onPriorityFilterChange={setPriorityFilter}
        onSelectPatient={(id) => router.push(`/nakes/pasien-lookup/${id}`)}
      />
    </div>
  );
}
