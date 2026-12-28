"use client";

import { useCallback, useEffect, useState } from "react";
import {
  OfflineOutboxItem,
  clearOutbox,
  getOutboxItems,
  removeOutboxItem,
  saveToOutbox,
  OUTBOX_UPDATED_EVENT,
} from "@/lib/storage/indexedDb";
import { encryptMedicalRecordPayload } from "@/features/medical-records/crypto-service";
import { getPatientDetailForDoctorServerAction } from "@/lib/actions/clinical";
import { getUserSession } from "@/lib/auth/auth";

export function useOfflineSync() {
  const [queue, setQueue] = useState<OfflineOutboxItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [syncLogs, setSyncLogs] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadQueue = useCallback(async () => {
    const items = await getOutboxItems();
    setQueue(items);
  }, []);

  const handleSyncNow = useCallback(async () => {
    const currentItems = await getOutboxItems();
    if (currentItems.length === 0) {
      setNotice({
        type: "err",
        text: "Antrean IndexedDB kosong — tidak ada berkas yang perlu disinkronkan.",
      });
      return;
    }

    setIsSyncing(true);
    setNotice(null);

    try {
      const response = await fetch("/api/v1/sync/outbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: currentItems.map((item) => ({
            recordId: item.recordId,
            patientId: item.patientId,
            encounterId: item.encounterId || null,
            faskesId: item.faskesId || "FAS-01",
            primaryIcd10: item.primaryIcd10 || "I10",
            diagnosisShort: item.diagnosisShort || "Pemeriksaan Klinis Offline",
            encryptedPayload: item.encryptedPayload,
            ivHex: item.ivHex,
            hmacDigest: item.hmacDigest,
            version: item.version || 1,
          })),
        }),
      });

      const body = await response.json();
      const syncPayload = body.data ?? body;
      const resultsList = Array.isArray(syncPayload?.results) ? syncPayload.results : null;

      if (!response.ok && !resultsList) {
        const errText =
          body.detail || body.message || `Sinkronisasi ditolak server (HTTP ${response.status}).`;
        setNotice({ type: "err", text: errText });
        setSyncLogs([`[GAGAL HTTP ${response.status}] ${errText}`]);
        return;
      }

      const logs: string[] = [];
      for (const res of (resultsList || []) as Array<{
        recordId: string;
        status: "SYNCED" | "ALREADY_EXISTS" | "REJECTED";
        reason?: string;
      }>) {
        if (res.status === "SYNCED" || res.status === "ALREADY_EXISTS") {
          await removeOutboxItem(res.recordId);
          logs.push(
            `[SUKSES] Berkas ${res.recordId} — ${
              res.status === "SYNCED"
                ? "Verifikasi HKDF+AEAD+HMAC lolos & tersimpan ke PostgreSQL."
                : res.reason || "Sudah tercatat di PostgreSQL."
            }`
          );
        } else {
          logs.push(
            `[DITOLAK] Berkas ${res.recordId} — ${res.reason || "Verifikasi HMAC gagal."}`
          );
        }
      }

      setSyncLogs(logs);
      await loadQueue();
      setNotice({
        type: (syncPayload.rejectedCount || 0) > 0 ? "err" : "ok",
        text: `Sinkronisasi selesai: ${syncPayload.syncedCount || 0} berkas tersimpan ke PostgreSQL, ${
          syncPayload.rejectedCount || 0
        } ditolak.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Koneksi ke server pusat terputus";
      setNotice({
        type: "err",
        text: `Tidak dapat menghubungi /api/v1/sync/outbox: ${msg}. Data tetap aman di IndexedDB lokal.`,
      });
    } finally {
      setIsSyncing(false);
    }
  }, [loadQueue]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadQueue();
    }, 0);

    const onOutboxChange = () => {
      void loadQueue();
    };
    const onAutoSync = () => {
      void handleSyncNow();
    };

    window.addEventListener(OUTBOX_UPDATED_EVENT, onOutboxChange);
    window.addEventListener("jagamedis-sync-requested", onAutoSync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(OUTBOX_UPDATED_EVENT, onOutboxChange);
      window.removeEventListener("jagamedis-sync-requested", onAutoSync);
    };
  }, [loadQueue, handleSyncNow]);

  const handleCreateEncryptedOfflineSample = async () => {
    setIsSimulating(true);
    setNotice(null);
    try {
      const session = getUserSession();
      if (!session?.id) {
        setNotice({
          type: "err",
          text: "Sesi dokter aktif tidak ditemukan. Silakan masuk ulang sebelum membuat antrean luring.",
        });
        return;
      }
      const detail = await getPatientDetailForDoctorServerAction("P-101");
      if (!detail.success || !detail.accessAllowed || !detail.patient?.encryptionKeyHex) {
        setNotice({
          type: "err",
          text: "Tidak dapat mengambil kunci enkripsi pasien P-101 dari sesi aktif (pastikan login sebagai Dokter DPJP berizin).",
        });
        return;
      }

      const recordId = `REC-OFF-${Date.now().toString().slice(-6)}`;
      const bundle = await encryptMedicalRecordPayload(
        {
          subjective:
            "Pemeriksaan rawat jalan luring saat jaringan faskes terputus (IndexedDB Outbox).",
          vitalSigns: { systolic: 132, diastolic: 84, heartRate: 78, temperature: 36.6, spo2: 98 },
          assessment: { icd10: "I10", desc: "Hipertensi Esensial Terkontrol (Offline PWA)" },
          plan: {
            resep: ["Amlodipine 10mg 1x1 pagi sesudah makan"],
            tindakan: "Kontrol tekanan darah ulang 14 hari",
          },
          meta: {
            dokterId: session.id,
            dokterNama: session.name || "Dokter DPJP",
            faskesNama: session.faskesName || "RSUP Dr. Sardjito",
            timestamp: new Date().toISOString(),
          },
        },
        detail.patient.encryptionKeyHex,
        { patientId: detail.patient.id, recordId, version: 1 }
      );

      await saveToOutbox({
        recordId,
        encounterId: "",
        patientId: detail.patient.id,
        patientName: detail.patient.name,
        faskesId: session?.faskesId || "FAS-01",
        faskesNama: session?.faskesName || "RSUP Dr. Sardjito",
        dokterNama: session?.name || "dr. Andi Pratama, Sp.PD",
        primaryIcd10: "I10",
        diagnosisShort: "Hipertensi Esensial Terkontrol (Offline PWA)",
        encryptedPayload: bundle.encryptedPayload,
        ivHex: bundle.ivHex,
        hmacDigest: bundle.hmacDigest,
        version: 1,
        clientCreatedAt: new Date().toISOString(),
        status: "PENDING_SYNC",
        retryCount: 0,
      });

      await loadQueue();
      setNotice({
        type: "ok",
        text: `Berkas ${recordId} dienkripsi nyata (HKDF + AES-256-GCM + AAD + HMAC) dan disimpan ke IndexedDB resilio_offline_db.`,
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleClearQueue = async () => {
    await clearOutbox();
    setQueue([]);
    setNotice({ type: "ok", text: "Seluruh antrean IndexedDB lokal telah dikosongkan." });
  };

  return {
    queue,
    isSyncing,
    isSimulating,
    syncLogs,
    notice,
    handleSyncNow,
    handleCreateEncryptedOfflineSample,
    handleClearQueue,
  };
}
