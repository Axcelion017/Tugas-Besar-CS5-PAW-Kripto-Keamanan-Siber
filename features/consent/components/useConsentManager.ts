"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import {
  revokeAccessServerAction,
  grantAccessServerAction,
  getAccessGrantsServerAction,
  updateAccessGrantServerAction,
  deleteAccessGrantServerAction,
} from "@/lib/actions/consent";
import { getFaskesListServerAction } from "@/lib/actions/faskes";
import {
  formatFaskesType,
  mapGrantRows,
  type DbDoctorOption,
  type DbFaskesOption,
  type GrantRow,
} from "./consent-types";

export function useConsentManager() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [doctors, setDoctors] = useState<DbDoctorOption[]>([]);
  const [faskesList, setFaskesList] = useState<DbFaskesOption[]>([]);
  const [targetType, setTargetType] = useState<"DOKTER" | "FASKES">("DOKTER");
  const [selectedEntityId, setSelectedEntityId] = useState("");
  const [validDays, setValidDays] = useState(7);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "REVOKED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [notif, setNotif] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDeleteGrantId, setPendingDeleteGrantId] = useState<string | null>(null);

  const fetchGrantsFromDb = useCallback(async (user: UserSession) => {
    const grantsRes = await getAccessGrantsServerAction(user.id);
    setGrants(grantsRes.success && Array.isArray(grantsRes.data) ? mapGrantRows(grantsRes.data) : []);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const s = getUserSession();
        if (!s || !active) return;
        setSession(s);

        const [, faskesRes] = await Promise.all([fetchGrantsFromDb(s), getFaskesListServerAction()]);
        if (!active) return;

        if (faskesRes.success && Array.isArray(faskesRes.data)) {
          const dbFaskes: DbFaskesOption[] = [];
          const dbDoctors: DbDoctorOption[] = [];
          for (const f of faskesRes.data as Array<{
            id: string;
            nama: string;
            tipe: string;
            kota: string;
            status: string;
            doctors?: Array<{ id: string; name: string; specialty: string }>;
          }>) {
            dbFaskes.push({
              id: f.id,
              nama: f.nama,
              tipe: formatFaskesType(f.tipe),
              kota: f.kota,
              status: f.status,
            });
            for (const d of f.doctors || []) {
              dbDoctors.push({
                id: d.id,
                name: d.name,
                specialty: d.specialty,
                faskesNama: f.nama,
                faskesStatus: f.status,
              });
            }
          }

          setFaskesList(dbFaskes);
          setDoctors(dbDoctors);

          const firstActiveDoc = dbDoctors.find((d) => d.faskesStatus !== "QUARANTINED");
          const firstActiveFaskes = dbFaskes.find((f) => f.status !== "QUARANTINED");
          if (firstActiveDoc) {
            setTargetType("DOKTER");
            setSelectedEntityId(firstActiveDoc.id);
          } else if (firstActiveFaskes) {
            setTargetType("FASKES");
            setSelectedEntityId(firstActiveFaskes.id);
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      active = false;
    };
  }, [fetchGrantsFromDb]);

  const showNotif = (type: "ok" | "err", msg: string) => {
    setNotif({ type, msg });
    setTimeout(() => setNotif(null), 4500);
  };

  const handleSwitchTargetType = (nextType: "DOKTER" | "FASKES") => {
    setTargetType(nextType);
    if (nextType === "DOKTER") {
      setSelectedEntityId(
        (doctors.find((d) => d.faskesStatus !== "QUARANTINED") || doctors[0])?.id || ""
      );
    } else {
      setSelectedEntityId(
        (faskesList.find((f) => f.status !== "QUARANTINED") || faskesList[0])?.id || ""
      );
    }
  };

  const handleExtendGrant = async (grantId: string, entityNama: string) => {
    if (!session || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await updateAccessGrantServerAction(grantId, 48);
      if (res.success) {
        await fetchGrantsFromDb(session);
        showNotif("ok", `Izin akses untuk ${entityNama} diperpanjang +48 jam.`);
      } else {
        showNotif("err", res.message || "Gagal memperpanjang izin akses.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteGrant = async () => {
    if (!session || !pendingDeleteGrantId || isSubmitting) return;
    const grantId = pendingDeleteGrantId;
    setIsSubmitting(true);
    try {
      const res = await deleteAccessGrantServerAction(grantId);
      if (res.success) {
        await fetchGrantsFromDb(session);
        showNotif("ok", `Riwayat izin akses ${grantId} berhasil dihapus permanen.`);
      } else {
        showNotif("err", res.message || "Gagal menghapus izin akses.");
      }
    } finally {
      setIsSubmitting(false);
      setPendingDeleteGrantId(null);
    }
  };

  const handleRevoke = async (grantId: string, entityNama: string) => {
    if (!session || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await revokeAccessServerAction(grantId);
      if (res.success) {
        await fetchGrantsFromDb(session);
        showNotif("ok", `Izin akses untuk ${entityNama} dicabut seketika (1-Click Revoke).`);
      } else {
        showNotif("err", res.message || "Gagal mencabut izin akses.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGrantNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !selectedEntityId || isSubmitting) return;

    const doctor =
      targetType === "DOKTER" ? doctors.find((d) => d.id === selectedEntityId) : undefined;
    const faskes =
      targetType === "FASKES" ? faskesList.find((f) => f.id === selectedEntityId) : undefined;

    if (faskes?.status === "QUARANTINED" || doctor?.faskesStatus === "QUARANTINED") {
      showNotif(
        "err",
        "Pemberian izin ditolak: Faskes terkait sedang berstatus KARANTINA (Kill-Switch Siber)."
      );
      return;
    }

    const entityNama = doctor ? doctor.name : faskes ? faskes.nama : "Entitas Kesehatan";
    setIsSubmitting(true);
    try {
      const res = await grantAccessServerAction({
        patientId: session.id,
        entityId: selectedEntityId,
        entityName: entityNama,
        entityType: targetType,
        durationHours: Number(validDays) * 24,
      });

      if (res.success) {
        await fetchGrantsFromDb(session);
        showNotif(
          "ok",
          `Izin akses RME berhasil diberikan kepada ${entityNama} selama ${validDays} hari.`
        );
      } else {
        showNotif("err", res.message || "Gagal mencatat pemberian izin akses.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCount = useMemo(
    () => grants.filter((g) => !g.isRevoked && !g.isExpired).length,
    [grants]
  );
  const revokedCount = useMemo(() => grants.filter((g) => g.isRevoked).length, [grants]);
  const filteredGrants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grants.filter((g) => {
      if (statusFilter === "ACTIVE" && (g.isRevoked || g.isExpired)) return false;
      if (statusFilter === "REVOKED" && !g.isRevoked) return false;
      if (
        q &&
        !g.entityNama.toLowerCase().includes(q) &&
        !g.scope.toLowerCase().includes(q) &&
        !g.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [grants, statusFilter, searchQuery]);

  return {
    grants,
    doctors,
    faskesList,
    targetType,
    selectedEntityId,
    setSelectedEntityId,
    validDays,
    setValidDays,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    notif,
    setNotif,
    isLoading,
    isSubmitting,
    pendingDeleteGrantId,
    setPendingDeleteGrantId,
    activeCount,
    revokedCount,
    filteredGrants,
    handleSwitchTargetType,
    handleExtendGrant,
    confirmDeleteGrant,
    handleRevoke,
    handleGrantNew,
  };
}
