"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import type { Appointment } from "@/lib/types";
import { BookingSchema } from "@/lib/validations/patient";
import { getFaskesListServerAction } from "@/lib/actions/faskes";
import {
  createAppointmentServerAction,
  getAppointmentsServerAction,
  updateAppointmentDetailsServerAction,
  deleteAppointmentServerAction,
} from "@/lib/actions/appointment";
import {
  formatFaskesType,
  getLocalTodayIso,
  mapDbAppointment,
  type DbFaskesOption,
  type RawDbAppointment,
} from "./booking-utils";

export function usePatientBooking() {
  const searchParams = useSearchParams();
  const preselectedFaskes = searchParams.get("faskesId") || "FAS-01";
  const preselectedDokter = searchParams.get("dokterId") || "DOC-01";
  const todayIso = getLocalTodayIso();

  const [session, setSession] = useState<UserSession | null>(null);
  const [faskesList, setFaskesList] = useState<DbFaskesOption[]>([]);
  const [faskesId, setFaskesId] = useState(preselectedFaskes);
  const [dokterId, setDokterId] = useState(preselectedDokter);
  const [tanggal, setTanggal] = useState(todayIso);
  const [jam, setJam] = useState("09:00 WIB");
  const [keluhanAwal, setKeluhanAwal] = useState("");
  const [autoConsent, setAutoConsent] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [aptFilter, setAptFilter] = useState<"ACTIVE" | "COMPLETED" | "ALL">("ACTIVE");
  const [editingAptId, setEditingAptId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleJam, setRescheduleJam] = useState("09:00 WIB");
  const [rescheduleFieldErrors, setRescheduleFieldErrors] = useState<Record<string, string>>({});
  const [pendingCancelAptId, setPendingCancelAptId] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setIsLoading(true);
      const s = getUserSession();
      if (active && s) setSession(s);

      try {
        const [faskesRes, aptsRes] = await Promise.all([
          getFaskesListServerAction(),
          s ? getAppointmentsServerAction({ patientId: s.id }) : Promise.resolve({ success: false, data: [] }),
        ]);

        if (active && faskesRes.success && Array.isArray(faskesRes.data)) {
          const list = (faskesRes.data as unknown as DbFaskesOption[]).map((f) => ({
            ...f,
            tipe: formatFaskesType(f.tipe),
          }));
          setFaskesList(list);

          const matchedFaskes = list.find((f) => f.id === preselectedFaskes) || list[0];
          if (matchedFaskes) {
            setFaskesId(matchedFaskes.id);
            const matchedDoc =
              matchedFaskes.doctors.find((d) => d.id === preselectedDokter) ||
              matchedFaskes.doctors[0];
            if (matchedDoc) setDokterId(matchedDoc.id);
          }
        }

        if (active && s && aptsRes.success && aptsRes.data) {
          const rows = aptsRes.data as unknown as RawDbAppointment[];
          setAppointments(
            rows.map((a) => mapDbAppointment(a, { patientName: s.name, patientNik: s.nik }))
          );
        } else if (active) {
          setAppointments([]);
        }
      } catch {
        if (active) setAppointments([]);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      active = false;
    };
  }, [preselectedDokter, preselectedFaskes]);

  const requestedFaskesParam = searchParams.get("faskesId");
  const requestedFaskesNotFound =
    faskesList.length > 0 &&
    Boolean(requestedFaskesParam) &&
    !faskesList.some((f) => f.id === requestedFaskesParam);
  const currentFaskes = faskesList.find((f) => f.id === faskesId) || faskesList[0];
  const availableDoctors = currentFaskes?.doctors || [];
  const currentDoctor = availableDoctors.find((d) => d.id === dokterId) || availableDoctors[0];
  const isSelectedFaskesQuarantined = currentFaskes?.status === "QUARANTINED";

  const handleFaskesChange = (nextId: string) => {
    setFaskesId(nextId);
    const nextFaskes = faskesList.find((f) => f.id === nextId);
    if (nextFaskes?.doctors[0]) {
      setDokterId(nextFaskes.doctors[0].id);
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotification(null);
    if (!session || !currentFaskes || !currentDoctor) return;

    if (isSelectedFaskesQuarantined) {
      setErrorMsg(
        `Pemesanan ditolak: ${currentFaskes.nama} sedang berstatus KARANTINA oleh Admin Regulator.`
      );
      return;
    }

    const validation = BookingSchema.safeParse({
      faskesId: currentFaskes.id,
      dokterId: currentDoctor.id,
      tanggal,
      jam,
      keluhanAwal,
      autoConsent,
    });
    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || "Data booking tidak valid.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAppointmentServerAction({
        faskesId: currentFaskes.id,
        dokterId: currentDoctor.id,
        tanggal,
        jam,
        poli: currentDoctor.specialty,
        keluhanAwal,
        autoConsent,
        patientId: session.id,
      });

      if (!res.success || !res.data) {
        setErrorMsg(res.message || "Gagal menyimpan jadwal antrean ke server.");
        return;
      }

      const created = res.data as unknown as RawDbAppointment;
      const newAppointment = mapDbAppointment(created, {
        patientName: session.name,
        patientNik: session.nik,
        faskesNama: currentFaskes.nama,
        dokterNama: currentDoctor.name,
      });

      setAppointments((prev) => [newAppointment, ...prev]);
      setAptFilter("ACTIVE");
      setNotification(
        `Tiket antrean ${created.id} berhasil dibuat${
          created.consentPin ? ` • PIN DPJP: ${created.consentPin}` : ""
        }.`
      );
      setKeluhanAwal("");
    } catch {
      setErrorMsg("Terjadi gangguan koneksi saat menyimpan booking ke server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmCancelAppointment = async () => {
    if (!pendingCancelAptId || isCancelling) return;
    const aptId = pendingCancelAptId;
    setIsCancelling(true);
    setErrorMsg(null);
    setNotification(null);

    try {
      const res = await deleteAppointmentServerAction(aptId);
      if (res.success) {
        setAppointments((prev) => prev.filter((a) => a.id !== aptId));
        setNotification(`Tiket antrean ${aptId} berhasil dibatalkan.`);
      } else {
        setErrorMsg(res.message || "Gagal membatalkan antrean.");
      }
    } catch {
      setErrorMsg("Terjadi kendala saat membatalkan antrean.");
    } finally {
      setIsCancelling(false);
      setPendingCancelAptId(null);
    }
  };

  const handleSaveReschedule = async (aptId: string) => {
    setErrorMsg(null);
    setNotification(null);
    setRescheduleFieldErrors({});

    if (!rescheduleDate) {
      setRescheduleFieldErrors({ tanggal: "Pilih tanggal baru untuk jadwal ulang." });
      setErrorMsg("Pilih tanggal baru untuk jadwal ulang.");
      return;
    }

    try {
      const res = await updateAppointmentDetailsServerAction(aptId, {
        tanggal: rescheduleDate,
        jam: rescheduleJam,
      });

      if (res.success) {
        setAppointments((prev) =>
          prev.map((a) =>
            a.id === aptId ? { ...a, tanggal: rescheduleDate, jam: rescheduleJam } : a
          )
        );
        setEditingAptId(null);
        setRescheduleFieldErrors({});
        setNotification(
          `Jadwal antrean ${aptId} berhasil diperbarui ke ${rescheduleDate} (${rescheduleJam}).`
        );
      } else {
        if (res.fieldErrors) setRescheduleFieldErrors(res.fieldErrors);
        setErrorMsg(res.message || "Gagal memperbarui jadwal.");
      }
    } catch {
      setErrorMsg("Terjadi kendala saat memperbarui jadwal antrean.");
    }
  };

  return {
    todayIso,
    requestedFaskesParam,
    requestedFaskesNotFound,
    faskesList,
    faskesId,
    dokterId,
    setDokterId,
    tanggal,
    setTanggal,
    jam,
    setJam,
    keluhanAwal,
    setKeluhanAwal,
    autoConsent,
    setAutoConsent,
    isSubmitting,
    isLoading,
    notification,
    setNotification,
    errorMsg,
    setErrorMsg,
    appointments,
    aptFilter,
    setAptFilter,
    editingAptId,
    setEditingAptId,
    rescheduleDate,
    setRescheduleDate,
    rescheduleJam,
    setRescheduleJam,
    rescheduleFieldErrors,
    setRescheduleFieldErrors,
    pendingCancelAptId,
    setPendingCancelAptId,
    isCancelling,
    currentFaskes,
    availableDoctors,
    currentDoctor,
    isSelectedFaskesQuarantined,
    handleFaskesChange,
    handleBookingSubmit,
    confirmCancelAppointment,
    handleSaveReschedule,
  };
}
