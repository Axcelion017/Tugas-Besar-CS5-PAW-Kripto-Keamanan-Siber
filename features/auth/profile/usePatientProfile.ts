"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import {
  FamilyMemberDto,
  getPatientProfileServerAction,
  updatePatientProfileServerAction,
  submitKycVerificationServerAction,
} from "@/lib/actions/auth";

export type ProfileTab = "MANDIRI" | "KELUARGA" | "KYC";

function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function usePatientProfile() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const initialTab: ProfileTab =
    initialTabParam === "keluarga" ? "KELUARGA" : initialTabParam === "kyc" ? "KYC" : "MANDIRI";

  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [isSubmittingKyc, setIsSubmittingKyc] = useState(false);

  const [statusKyc, setStatusKyc] = useState<"PENDING" | "VERIFIED" | "REJECTED">("PENDING");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [mrn, setMrn] = useState("");
  const [patientId, setPatientId] = useState("");
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberDto[]>([]);
  const todayIso = getLocalTodayIso();

  const [phone, setPhone] = useState("");
  const [alamat, setAlamat] = useState("");
  const [golDarah, setGolDarah] = useState("O+");
  const [alergi, setAlergi] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("Keluarga");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  const [nik, setNik] = useState("");
  const [namaKtp, setNamaKtp] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("1995-01-01");
  const [ktpFileName, setKtpFileName] = useState("");
  const [selfieFileName, setSelfieFileName] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const watermarkString = `HANYA UNTUK VERIFIKASI JAGAMEDIS - ${new Date().toLocaleDateString("id-ID")}`;

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const s = getUserSession();
      if (!s) {
        if (active) setIsLoading(false);
        return;
      }
      if (active) setSession(s);

      try {
        const res = await getPatientProfileServerAction(s.id);
        if (active && res.success && res.data?.patient) {
          const p = res.data.patient;
          setPatientId(p.id);
          setMrn(p.mrn);
          const latestKyc = res.data.latestKyc;
          if (res.data.statusAccount === "VERIFIED") {
            setStatusKyc("VERIFIED");
            setRejectionReason(null);
          } else if (res.data.statusAccount === "REJECTED" || latestKyc?.status === "REJECTED") {
            setStatusKyc("REJECTED");
            setRejectionReason(latestKyc?.alasanPenolakan || null);
          } else {
            setStatusKyc("PENDING");
            setRejectionReason(null);
          }

          setPhone(p.emergencyContactPhone || s.phone || "");
          setGolDarah(p.bloodType || "O+");
          setAlergi(p.allergies?.join(", ") || "");
          setEmergencyName(p.emergencyContactName || "");
          setEmergencyRelation(p.emergencyContactRelation || "Keluarga");
          setEmergencyPhone(p.emergencyContactPhone || "");
          setNik(p.nik.startsWith("TEMP-") ? "" : p.nik);
          setNamaKtp(p.name);
          if (p.birthDate) {
            setTanggalLahir(new Date(p.birthDate).toISOString().split("T")[0]);
          }

          const rawFamily = (p.familyMembers || []) as Array<{
            id: string;
            name: string;
            nik: string;
            relation: string;
            birthDate: Date | string;
          }>;
          setFamilyMembers(
            rawFamily.map((f) => ({
              id: f.id,
              name: f.name,
              nik: f.nik,
              relation: (f.relation as FamilyMemberDto["relation"]) || "Anak",
              birthDate: new Date(f.birthDate).toISOString().split("T")[0],
            }))
          );
        }
      } catch (e) {
        console.warn("Load profile error:", e);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    if (!patientId) return;

    setIsSubmittingContact(true);
    try {
      const res = await updatePatientProfileServerAction(patientId, {
        phone,
        bloodType: golDarah,
        allergies: alergi
          ? alergi
              .split(",")
              .map((a) => a.trim())
              .filter(Boolean)
          : [],
        emergencyContactName: emergencyName,
        emergencyContactRelation: emergencyRelation,
        emergencyContactPhone: emergencyPhone,
      });

      setToast({
        type: res.success ? "success" : "error",
        text: res.success ? "Data kontak dan biodata mandiri berhasil disimpan." : res.message,
      });
    } catch {
      setToast({ type: "error", text: "Terjadi kendala saat memperbarui data mandiri." });
    } finally {
      setIsSubmittingContact(false);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    if (!session || !patientId) return;

    if (!/^\d{16}$/.test(nik)) {
      setToast({ type: "error", text: "NIK wajib terdiri dari tepat 16 digit angka kependudukan." });
      return;
    }

    if (!ktpFileName || !selfieFileName) {
      setToast({
        type: "error",
        text: "Berkas foto KTP asli dan swafoto wajah (selfie) wajib dipilih sebelum mengajukan e-KYC.",
      });
      return;
    }

    setIsSubmittingKyc(true);
    try {
      const res = await submitKycVerificationServerAction({
        userId: session.id,
        patientId,
        nik,
        namaLengkap: namaKtp,
        tanggalLahir,
        alamat: alamat || "Alamat domisili terdaftar",
        ktpUrl: `/uploads/ktp-${nik}.jpg`,
        selfieUrl: `/uploads/selfie-${nik}.jpg`,
        watermarkText: watermarkString,
      });

      setToast({
        type: res.success ? "success" : "error",
        text: res.success
          ? "Pengajuan verifikasi e-KYC NIK berhasil dikirim ke Admin Kemenkes."
          : res.message,
      });
    } catch {
      setToast({ type: "error", text: "Terjadi kendala saat mengirimkan pengajuan e-KYC." });
    } finally {
      setIsSubmittingKyc(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    session,
    isLoading,
    isSubmittingContact,
    isSubmittingKyc,
    statusKyc,
    rejectionReason,
    mrn,
    familyMembers,
    setFamilyMembers,
    todayIso,
    phone,
    setPhone,
    alamat,
    setAlamat,
    golDarah,
    setGolDarah,
    alergi,
    setAlergi,
    emergencyName,
    setEmergencyName,
    emergencyRelation,
    setEmergencyRelation,
    emergencyPhone,
    setEmergencyPhone,
    nik,
    setNik,
    namaKtp,
    setNamaKtp,
    tanggalLahir,
    setTanggalLahir,
    ktpFileName,
    setKtpFileName,
    selfieFileName,
    setSelfieFileName,
    toast,
    setToast,
    watermarkString,
    handleSaveContact,
    handleSubmitKyc,
  };
}
