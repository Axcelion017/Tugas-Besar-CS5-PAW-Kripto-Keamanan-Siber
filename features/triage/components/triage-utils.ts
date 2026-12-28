// features/triage/components/triage-utils.ts
// Pemetaan antrean triase, Clinical Decision Support (CDS) tanda vital abnormal, & builder cetak

import type { Appointment, TriaseLevel } from "@/lib/types";
import type { PrintableRecordData } from "@/components/clinical/PrintableMedicalResume";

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
  checkInTime?: string | null;
  triageAssessment?: { triaseLevel: string } | null;
}

export function mapDbTriageAppointments(rows: unknown[]): Appointment[] {
  return (rows as RawTriageAppointment[]).map((a) => ({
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
    status: (a.status as Appointment["status"]) || "WAITING_TRIAGE",
    consentActive: Boolean(a.consentActive),
    checkInTime: a.checkInTime
      ? new Date(a.checkInTime).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB"
      : undefined,
    triaseLevel: (a.triageAssessment?.triaseLevel as TriaseLevel) || undefined,
  }));
}

export interface TriageCdsResult {
  abnormalAlerts: string[];
  isSpo2Critical: boolean;
  isBpCritical: boolean;
  isTempAbnormal: boolean;
  isHrAbnormal: boolean;
  isRrAbnormal: boolean;
}

export function evaluateTriageCdsAlerts(vitals: {
  systolic: number;
  diastolic: number;
  heartRate: number;
  temperature: number;
  respiratoryRate: number;
  spo2: number;
}): TriageCdsResult {
  const { systolic, diastolic, heartRate, temperature, respiratoryRate, spo2 } = vitals;
  const abnormalAlerts: string[] = [];

  const isSpo2Critical = !Number.isNaN(spo2) && spo2 > 0 && spo2 < 92;
  const isBpCritical =
    (!Number.isNaN(systolic) && (systolic >= 180 || (systolic > 0 && systolic < 90))) ||
    (!Number.isNaN(diastolic) && diastolic >= 110);
  const isTempAbnormal =
    !Number.isNaN(temperature) && (temperature >= 38.5 || (temperature > 0 && temperature < 35.5));
  const isHrAbnormal = !Number.isNaN(heartRate) && (heartRate > 120 || (heartRate > 0 && heartRate < 50));
  const isRrAbnormal =
    !Number.isNaN(respiratoryRate) && (respiratoryRate > 24 || (respiratoryRate > 0 && respiratoryRate < 12));

  if (isSpo2Critical)
    abnormalAlerts.push(`SpO2 Kritis (${spo2}% < 92%) — Indikasi Hipoksia / P1 MERAH`);
  if (isBpCritical)
    abnormalAlerts.push(
      `Tekanan Darah Kritis (${systolic}/${diastolic} mmHg) — Krisis Hipertensi/Hipotensi`
    );
  if (isTempAbnormal) abnormalAlerts.push(`Suhu Tubuh Abnormal (${temperature} °C)`);
  if (isHrAbnormal) abnormalAlerts.push(`Detak Jantung Abnormal (${heartRate} bpm)`);
  if (isRrAbnormal) abnormalAlerts.push(`Frekuensi Napas Abnormal (${respiratoryRate} x/mnt)`);

  return {
    abnormalAlerts,
    isSpo2Critical,
    isBpCritical,
    isTempAbnormal,
    isHrAbnormal,
    isRrAbnormal,
  };
}

export function buildTriagePrintData(
  selectedApt: Appointment,
  triaseLevel: TriaseLevel,
  vitals: {
    systolic: number;
    diastolic: number;
    heartRate: number;
    temperature: number;
    spo2: number;
  },
  catatanPerawat: string
): PrintableRecordData {
  return {
    recordId: `TRIASE-${selectedApt.id}`,
    faskesNama: selectedApt.faskesNama || "RSUP Dr. Sardjito",
    patientNama: selectedApt.pasienNama,
    patientNik: selectedApt.pasienNik || "-",
    patientMrn: selectedApt.pasienId,
    tanggalPeriksa: selectedApt.tanggal,
    poli: selectedApt.poli,
    dokterNama: selectedApt.dokterNama || "Menunggu Penunjukan DPJP",
    dokterSpecialty: selectedApt.poli,
    dokterStr: "-",
    dokterSip: "-",
    perawatNama: "Perawat Triase Loket",
    perawatNip: "-",
    triaseLevel,
    triageVitals: vitals,
    subjective: selectedApt.keluhanAwal,
    diagnosisIcd10: "PENDING",
    diagnosisShort: "Pengkajian Awal Triase Keperawatan",
    prescriptions: [],
    edukasiDokter: catatanPerawat || "Menunggu konsultasi DPJP",
    version: 1,
  };
}
