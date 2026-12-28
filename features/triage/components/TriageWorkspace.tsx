"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Appointment, TriaseLevel } from "@/lib/types";
import { TriaseSchema } from "@/lib/validations/triage";
import { submitTriageServerAction } from "@/lib/actions/triage";
import { getAppointmentsServerAction } from "@/lib/actions/appointment";
import { PrintableMedicalResume } from "@/components/clinical/PrintableMedicalResume";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import {
  buildTriagePrintData,
  evaluateTriageCdsAlerts,
  mapDbTriageAppointments,
} from "./triage-utils";
import { TriageFormPanel } from "./TriageFormPanel";

export function TriageWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedAptId = searchParams.get("aptId") || "";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAptId, setSelectedAptId] = useState<string>(preselectedAptId);

  const [systolic, setSystolic] = useState("120");
  const [diastolic, setDiastolic] = useState("80");
  const [heartRate, setHeartRate] = useState("78");
  const [temperature, setTemperature] = useState("36.6");
  const [respiratoryRate, setRespiratoryRate] = useState("18");
  const [spo2, setSpo2] = useState("98");
  const [beratBadan, setBeratBadan] = useState("65");
  const [tinggiBadan, setTinggiBadan] = useState("168");
  const [triaseLevel, setTriaseLevel] = useState<TriaseLevel>("HIJAU");
  const [catatanPerawat, setCatatanPerawat] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notif, setNotif] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const aptsRes = await getAppointmentsServerAction();
        if (active && aptsRes.success && Array.isArray(aptsRes.data)) {
          const mappedApts = mapDbTriageAppointments(aptsRes.data as unknown[]);
          setAppointments(mappedApts);

          if (preselectedAptId && mappedApts.some((a) => a.id === preselectedAptId)) {
            setSelectedAptId(preselectedAptId);
          } else {
            const triageQueue = mappedApts.filter(
              (a) => a.status === "WAITING_TRIAGE" || a.status === "PENDING_ARRIVAL"
            );
            if (triageQueue.length > 0) {
              setSelectedAptId(triageQueue[0].id);
            }
          }
        }
      } catch (err) {
        console.warn("Gagal memuat antrean triase dari PostgreSQL:", err);
      }
    }

    void loadData();
    return () => {
      active = false;
    };
  }, [preselectedAptId]);

  const selectedApt = appointments.find((a) => a.id === selectedAptId) || null;
  const numSys = Number(systolic);
  const numDia = Number(diastolic);
  const numHr = Number(heartRate);
  const numTemp = Number(temperature);
  const numRr = Number(respiratoryRate);
  const numSpo2 = Number(spo2);

  const cds = evaluateTriageCdsAlerts({
    systolic: numSys,
    diastolic: numDia,
    heartRate: numHr,
    temperature: numTemp,
    respiratoryRate: numRr,
    spo2: numSpo2,
  });

  const handleSubmitTriase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotif(null);

    if (!selectedApt) {
      setErrorMsg("Pilih antrean pasien triase yang valid terlebih dahulu.");
      return;
    }

    const validation = TriaseSchema.safeParse({
      systolic: numSys,
      diastolic: numDia,
      heartRate: numHr,
      temperature: numTemp,
      respiratoryRate: numRr,
      spo2: numSpo2,
      beratBadan: Number(beratBadan),
      tinggiBadan: Number(tinggiBadan),
      triaseLevel,
      catatanPerawat: catatanPerawat || undefined,
    });

    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || "Data tanda vital tidak valid.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitTriageServerAction(selectedApt.id, {
        systolic: numSys,
        diastolic: numDia,
        heartRate: numHr,
        temperature: numTemp,
        respiratoryRate: numRr,
        spo2: numSpo2,
        beratBadan: Number(beratBadan),
        tinggiBadan: Number(tinggiBadan),
        triaseLevel,
        catatanPerawat,
      });

      if (!res.success) {
        setErrorMsg(res.message || "Gagal menyimpan pengkajian triase ke PostgreSQL.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === selectedApt.id
            ? { ...a, triaseLevel, status: "WAITING_DOCTOR" as const }
            : a
        )
      );

      setNotif(
        `Pemeriksaan triase ${selectedApt.pasienNama} tersimpan di PostgreSQL dengan kategori ${triaseLevel}. Status antrean beralih ke WAITING_DOCTOR.`
      );
      setTimeout(() => {
        router.push(`/staf/assign-dpjp?aptId=${encodeURIComponent(selectedApt.id)}`);
      }, 1200);
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat menyimpan triase.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const queueTriase = appointments.filter(
    (a) => a.status === "WAITING_TRIAGE" || a.status === "PENDING_ARRIVAL"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Meja Staf Nakes", href: "/staf" },
              { label: "Triase & Tanda Vital Awal" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Input Tanda-Tanda Vital Awal & Penentuan Tingkat Triase
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Data tanda vital & peralihan status ke <code className="font-mono">WAITING_DOCTOR</code>{" "}
            disimpan atomik di PostgreSQL.
          </p>
        </div>

        {selectedApt && (
          <button
            type="button"
            onClick={() => setIsPrintOpen(true)}
            className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition cursor-pointer self-start md:self-auto shrink-0"
          >
            <span>Cetak Lembar Triase & Kunjungan</span>
          </button>
        )}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-black text-slate-900">
            Antrean Menunggu Triase ({queueTriase.length})
          </h2>

          {queueTriase.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Tidak ada pasien yang mengantre di ruang triase saat ini.
            </p>
          ) : (
            <div className="space-y-2">
              {queueTriase.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedAptId(a.id)}
                  type="button"
                  className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    selectedAptId === a.id
                      ? "bg-amber-50 border-amber-300 shadow-xs"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-slate-500">{a.id}</span>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      {a.checkInTime || a.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 mt-1">{a.pasienNama}</h4>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {a.poli} • &quot;{a.keluhanAwal}&quot;
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <TriageFormPanel
          selectedApt={selectedApt}
          cds={cds}
          systolic={systolic}
          diastolic={diastolic}
          heartRate={heartRate}
          temperature={temperature}
          respiratoryRate={respiratoryRate}
          spo2={spo2}
          beratBadan={beratBadan}
          tinggiBadan={tinggiBadan}
          triaseLevel={triaseLevel}
          catatanPerawat={catatanPerawat}
          isSubmitting={isSubmitting}
          onSystolicChange={setSystolic}
          onDiastolicChange={setDiastolic}
          onHeartRateChange={setHeartRate}
          onTemperatureChange={setTemperature}
          onRespiratoryRateChange={setRespiratoryRate}
          onSpo2Change={setSpo2}
          onBeratBadanChange={setBeratBadan}
          onTinggiBadanChange={setTinggiBadan}
          onTriaseLevelChange={setTriaseLevel}
          onCatatanChange={setCatatanPerawat}
          onSubmit={handleSubmitTriase}
        />
      </div>

      {isPrintOpen && selectedApt && (
        <PrintableMedicalResume
          onClose={() => setIsPrintOpen(false)}
          data={buildTriagePrintData(
            selectedApt,
            triaseLevel,
            {
              systolic: numSys,
              diastolic: numDia,
              heartRate: numHr,
              temperature: numTemp,
              spo2: numSpo2,
            },
            catatanPerawat
          )}
        />
      )}
    </div>
  );
}
