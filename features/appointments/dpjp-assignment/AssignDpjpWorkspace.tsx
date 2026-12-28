"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { Appointment, TriaseLevel } from "@/lib/types";
import { AssignDpjpSchema } from "@/lib/validations/triage";
import { assignDpjpServerAction, getAppointmentsServerAction } from "@/lib/actions/appointment";
import { getFaskesListServerAction } from "@/lib/actions/faskes";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { DpjpQueueSidebar } from "./DpjpQueueSidebar";
import { AssignDpjpFormCard, type DbDoctorOption } from "./AssignDpjpFormCard";

interface RawTriageAppointment {
  id: string;
  patientId: string;
  patient?: { name?: string; nik?: string };
  faskesId: string;
  faskes?: { nama?: string };
  doctorId: string;
  doctor?: { name?: string };
  poli: string;
  tanggal: Date | string;
  jam: string;
  keluhanAwal: string;
  status: string;
  consentActive?: boolean;
  triageAssessment?: {
    triaseLevel: string;
    systolic: number;
    diastolic: number;
    heartRate: number;
    temperature: number;
    respiratoryRate: number;
    spo2: number;
    beratBadan?: number | null;
    tinggiBadan?: number | null;
  } | null;
}

function AssignDpjpContent() {
  const searchParams = useSearchParams();
  const preselectedAptId = searchParams.get("aptId") || "";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<DbDoctorOption[]>([]);
  const [selectedAptId, setSelectedAptId] = useState<string>(preselectedAptId);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("DOC-01");
  const [inputPin, setInputPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [aptsRes, faskesRes] = await Promise.all([
          getAppointmentsServerAction(),
          getFaskesListServerAction(),
        ]);

        if (faskesRes.success && Array.isArray(faskesRes.data)) {
          const docList: DbDoctorOption[] = [];
          for (const f of faskesRes.data as unknown as Array<{
            nama: string;
            doctors: Array<{ id: string; name: string; specialty: string }>;
          }>) {
            for (const d of f.doctors || []) {
              docList.push({
                id: d.id,
                name: d.name,
                specialty: d.specialty,
                hospital: f.nama,
              });
            }
          }
          setDoctors(docList);
          if (docList.length > 0) {
            setSelectedDoctorId((prev) =>
              docList.some((d) => d.id === prev) ? prev : docList[0].id
            );
          }
        }

        if (aptsRes.success && Array.isArray(aptsRes.data)) {
          const mappedApts: Appointment[] = (
            aptsRes.data as unknown as RawTriageAppointment[]
          ).map((a) => ({
            id: a.id,
            pasienId: a.patientId,
            pasienNama: a.patient?.name || "Pasien",
            pasienNik: a.patient?.nik || "-",
            faskesId: a.faskesId,
            faskesNama: a.faskes?.nama || "RSUP Dr. Sardjito",
            dokterId: a.doctorId,
            dokterNama: a.doctor?.name || "Dokter DPJP",
            poli: a.poli,
            tanggal: new Date(a.tanggal).toISOString().split("T")[0],
            jam: a.jam,
            keluhanAwal: a.keluhanAwal,
            status: (a.status as Appointment["status"]) || "WAITING_DOCTOR",
            consentActive: !!a.consentActive,
            triaseLevel: (a.triageAssessment?.triaseLevel as TriaseLevel) || undefined,
            triaseVitals: a.triageAssessment
              ? {
                  systolic: a.triageAssessment.systolic,
                  diastolic: a.triageAssessment.diastolic,
                  heartRate: a.triageAssessment.heartRate,
                  temperature: Number(a.triageAssessment.temperature),
                  respiratoryRate: a.triageAssessment.respiratoryRate,
                  spo2: a.triageAssessment.spo2,
                  beratBadan: a.triageAssessment.beratBadan
                    ? Number(a.triageAssessment.beratBadan)
                    : undefined,
                  tinggiBadan: a.triageAssessment.tinggiBadan
                    ? Number(a.triageAssessment.tinggiBadan)
                    : undefined,
                }
              : undefined,
          }));

          setAppointments(mappedApts);

          if (preselectedAptId && mappedApts.some((a) => a.id === preselectedAptId)) {
            setSelectedAptId(preselectedAptId);
          } else {
            const firstWaiting = mappedApts.find((a) => a.status === "WAITING_DOCTOR");
            if (firstWaiting) setSelectedAptId(firstWaiting.id);
          }
        }
      } catch (err) {
        console.warn("Gagal memuat daftar Assign DPJP dari PostgreSQL:", err);
      }
    }

    void loadData();
  }, [preselectedAptId]);

  const isAptNotFound =
    appointments.length > 0 &&
    !!preselectedAptId &&
    !appointments.some((a) => a.id === preselectedAptId);
  const selectedApt = appointments.find((a) => a.id === selectedAptId) || null;
  const targetDoctor = doctors.find((d) => d.id === selectedDoctorId) || doctors[0];

  const handleAssignDpjp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotif(null);

    const validation = AssignDpjpSchema.safeParse({
      aptId: selectedAptId,
      doctorId: selectedDoctorId,
      inputPin: inputPin.trim(),
    });

    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || "Data penugasan DPJP tidak valid.");
      return;
    }

    if (!selectedApt) {
      setErrorMsg("Pilih antrean pasien yang valid terlebih dahulu.");
      return;
    }
    if (!targetDoctor) {
      setErrorMsg("Pilih dokter DPJP yang bertugas.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await assignDpjpServerAction({
        aptId: selectedAptId,
        doctorId: selectedDoctorId,
        inputPin: inputPin.trim(),
      });

      if (!res.success) {
        setErrorMsg(res.message || "Gagal menyimpan penugasan DPJP ke PostgreSQL.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === selectedApt.id
            ? {
                ...a,
                status: "IN_EXAMINATION" as const,
                dokterId: targetDoctor.id,
                dokterNama: targetDoctor.name,
                dpjpId: targetDoctor.id,
                dpjpNama: targetDoctor.name,
              }
            : a
        )
      );

      setNotif(
        `Active Encounter Ticket diterbitkan di PostgreSQL! Pasien ${selectedApt.pasienNama} diarahkan ke ${targetDoctor.name} (DPJP).`
      );
      setInputPin("");
    } catch {
      setErrorMsg("Gagal menghubungi server untuk verifikasi PIN persetujuan pasien.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const queueWaitingDoctor = appointments.filter((a) => a.status === "WAITING_DOCTOR");

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Meja Staf Nakes", href: "/staf" },
            { label: "Pengarahan Dokter (DPJP)" },
          ]}
        />
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
          Pengarahan Pasien ke Dokter Penanggung Jawab Pelayanan (DPJP)
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Menampilkan hasil triase riil dari PostgreSQL dan menerbitkan{" "}
          <strong>Active Encounter Ticket</strong> terverifikasi PIN 6-digit.
        </p>
      </div>

      {isAptNotFound && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-between">
          <span>
            Peringatan: Antrean dengan ID &quot;{preselectedAptId}&quot; tidak ditemukan dalam
            daftar atau belum menyelesaikan tahap triase keperawatan.
          </span>
          <span className="text-[10px] font-mono uppercase bg-amber-200 px-2 py-0.5 rounded">
            ID Tidak Terdaftar
          </span>
        </div>
      )}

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DpjpQueueSidebar
          queue={queueWaitingDoctor}
          selectedAptId={selectedAptId}
          onSelect={setSelectedAptId}
        />

        <AssignDpjpFormCard
          selectedApt={selectedApt}
          doctors={doctors}
          selectedDoctorId={selectedDoctorId}
          inputPin={inputPin}
          isSubmitting={isSubmitting}
          onChangeDoctorId={setSelectedDoctorId}
          onChangePin={setInputPin}
          onSubmit={handleAssignDpjp}
        />
      </div>
    </div>
  );
}

export function AssignDpjpWorkspace() {
  return (
    <Suspense
      fallback={<div className="text-slate-500 text-sm p-6">Memuat halaman penugasan DPJP...</div>}
    >
      <AssignDpjpContent />
    </Suspense>
  );
}
