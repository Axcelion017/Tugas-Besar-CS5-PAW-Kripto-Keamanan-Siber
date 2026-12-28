"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RegisterNakesDbSchema } from "@/lib/validations/auth";
import { registerNakesServerAction } from "@/lib/actions/auth";
import { getFaskesListServerAction } from "@/lib/actions/faskes";

export interface FaskesOption {
  id: string;
  nama: string;
  tipe: string;
  kota: string;
  status: string;
}

export const SPESIALISASI_LIST = [
  "Spesialis Penyakit Dalam",
  "Spesialis Kardiologi",
  "Spesialis Anak",
  "Dokter Umum",
  "Spesialis Bedah Umum",
  "Spesialis Obstetri & Ginekologi",
  "Spesialis Saraf",
  "Dokter Gigi",
] as const;

function formatFaskesType(tipe: string): string {
  if (tipe === "RUMAH_SAKIT") return "Rumah Sakit";
  if (tipe === "KLINIK_PRATAMA") return "Klinik Pratama";
  if (tipe === "PUSKESMAS") return "Puskesmas";
  return tipe;
}

export function useRegisterNakes() {
  const router = useRouter();
  const [faskesOptions, setFaskesOptions] = useState<FaskesOption[]>([]);
  const [isLoadingFaskes, setIsLoadingFaskes] = useState(true);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [nik, setNik] = useState("");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [strNumber, setStrNumber] = useState("");
  const [sipNumber, setSipNumber] = useState("");
  const [spesialisasi, setSpesialisasi] = useState<string>(SPESIALISASI_LIST[0]);
  const [faskesId, setFaskesId] = useState("");
  const [dokumenStrFileName, setDokumenStrFileName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    return () => {
      setIsSubmitting(false);
      setErrorMsg("");
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadFaskes() {
      try {
        const res = await getFaskesListServerAction();
        if (active && res.success && Array.isArray(res.data)) {
          const list = (res.data as unknown as FaskesOption[]).map((f) => ({
            id: f.id,
            nama: f.nama,
            tipe: formatFaskesType(f.tipe),
            kota: f.kota,
            status: f.status,
          }));
          setFaskesOptions(list);
          const firstActive = list.find((f) => f.status !== "QUARANTINED") || list[0];
          if (firstActive) setFaskesId(firstActive.id);
        }
      } finally {
        if (active) setIsLoadingFaskes(false);
      }
    }
    void loadFaskes();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (password !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi tidak cocok. Harap periksa kembali.");
      return;
    }

    const selectedFaskes = faskesOptions.find((f) => f.id === faskesId);
    const payload = {
      username,
      email,
      password,
      nik,
      namaLengkap,
      strNumber,
      sipNumber,
      spesialisasi,
      faskesId,
      faskesNama: selectedFaskes?.nama || "",
      dokumenStrFileName,
      strDokumenUploaded: Boolean(dokumenStrFileName),
    };

    const validation = RegisterNakesDbSchema.safeParse(payload);
    if (!validation.success) {
      setErrorMsg(
        validation.error.issues[0]?.message || "Data pendaftaran tenaga medis tidak valid."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerNakesServerAction(payload);
      if (!res.success) {
        setErrorMsg(res.message);
        setIsSubmitting(false);
        return;
      }
      router.push(`/verifikasi-pending?role=nakes&nama=${encodeURIComponent(namaLengkap)}`);
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat menyimpan pengajuan kredensial ke server.");
      setIsSubmitting(false);
    }
  };

  return {
    faskesOptions,
    isLoadingFaskes,
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    nik,
    setNik,
    namaLengkap,
    setNamaLengkap,
    strNumber,
    setStrNumber,
    sipNumber,
    setSipNumber,
    spesialisasi,
    setSpesialisasi,
    faskesId,
    setFaskesId,
    dokumenStrFileName,
    setDokumenStrFileName,
    isSubmitting,
    errorMsg,
    handleSubmit,
  };
}
