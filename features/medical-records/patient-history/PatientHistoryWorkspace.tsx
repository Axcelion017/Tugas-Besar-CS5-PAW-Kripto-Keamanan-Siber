"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { getUserSession, UserSession } from "@/lib/auth/auth";
import { getMedicalRecordsServerAction } from "@/lib/actions/clinical";
import { createAuditLogServerAction } from "@/lib/actions/audit";
import {
  CanonicalSoapPayload,
  decryptMedicalRecordPayload,
} from "@/features/medical-records/crypto-service";
import { IconFileText, IconLock, IconSearch, IconUnlock } from "@/components/ui/Icons";
import { mapDbMedicalRecords, type EnrichedMedicalRecord } from "./types";
import { PatientRecordCard } from "./PatientRecordCard";

export function PatientHistoryWorkspace() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [records, setRecords] = useState<EnrichedMedicalRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [decryptedMap, setDecryptedMap] = useState<Record<string, CanonicalSoapPayload>>({});
  const [hmacStatusMap, setHmacStatusMap] = useState<Record<string, boolean>>({});
  const [decryptErrorMap, setDecryptErrorMap] = useState<Record<string, string>>({});
  const [isDecryptingAll, setIsDecryptingAll] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [viewFilter, setViewFilter] = useState<"ALL" | "LOCKED" | "UNLOCKED" | "ADDENDUM">("ALL");

  useEffect(() => {
    let active = true;
    async function loadData() {
      setIsLoading(true);
      const s = getUserSession();
      if (!s || !active) {
        if (active) setIsLoading(false);
        return;
      }
      setSession(s);

      let recordList: EnrichedMedicalRecord[] = [];
      try {
        const dbRes = await getMedicalRecordsServerAction({ patientId: s.id });
        if (dbRes.success && dbRes.data && dbRes.data.length > 0) {
          recordList = mapDbMedicalRecords(dbRes.data as unknown[], s.name);
        }
      } catch {
        // Biarkan kosong secara jujur bila server tidak terjangkau (Fail-Closed & Anti-BOLA)
      }

      if (active) {
        setRecords(recordList);
        setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const patientKey = session?.encryptionKeyHex;

  const handleDecryptSingle = async (rec: EnrichedMedicalRecord) => {
    setDecryptErrorMap((prev) => {
      const next = { ...prev };
      delete next[rec.recordId];
      return next;
    });

    const result = await decryptMedicalRecordPayload(
      {
        encryptedPayload: rec.encryptedPayload,
        ivHex: rec.ivHex,
        hmacDigest: rec.hmacDigest,
      },
      patientKey,
      {
        patientId: rec.patientId,
        recordId: rec.recordId,
        version: rec.version,
      }
    );

    if (result.ok) {
      setHmacStatusMap((prev) => ({ ...prev, [rec.recordId]: true }));
      setDecryptedMap((prev) => ({ ...prev, [rec.recordId]: result.data }));
      return;
    }

    setHmacStatusMap((prev) => ({ ...prev, [rec.recordId]: false }));
    setDecryptedMap((prev) => {
      const next = { ...prev };
      delete next[rec.recordId];
      return next;
    });
    setDecryptErrorMap((prev) => ({ ...prev, [rec.recordId]: result.message }));

    await createAuditLogServerAction({
      action: "HMAC_MISMATCH",
      targetResource: `/api/rme/record/${rec.recordId}`,
      severity: "CRITICAL",
      detail: `Fail-Closed Triggered di Portal Pasien (${result.errorCode}): ${result.message}`,
    }).catch(() => {});
  };

  const handleDecryptAll = async () => {
    setIsDecryptingAll(true);
    for (const rec of records) {
      await handleDecryptSingle(rec);
    }
    setIsDecryptingAll(false);
  };

  const decryptedCount = Object.keys(decryptedMap).length;
  const totalImages = useMemo(
    () => records.reduce((acc, r) => acc + (r.medicalImages?.length || 0), 0),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return records.filter((r) => {
      const isOpen = Boolean(decryptedMap[r.recordId]);
      if (viewFilter === "LOCKED" && isOpen) return false;
      if (viewFilter === "UNLOCKED" && !isOpen) return false;
      if (viewFilter === "ADDENDUM" && r.version <= 1) return false;
      if (!q) return true;
      return (
        r.diagnosisShort.toLowerCase().includes(q) ||
        r.dokterNama.toLowerCase().includes(q) ||
        r.faskesNama.toLowerCase().includes(q) ||
        r.primaryIcd10.toLowerCase().includes(q) ||
        r.recordId.toLowerCase().includes(q)
      );
    });
  }, [records, filterQuery, viewFilter, decryptedMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: "Portal Pasien", href: "/pasien" },
              { label: "Rekam Medis (RME)" },
            ]}
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Riwayat Rekam Medis Elektronik
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-2xl">
            Seluruh catatan pemeriksaan SOAP, tanda vital, dan resep obat dienkripsi di sisi klien sesuai{" "}
            <strong>Permenkes No. 24/2022</strong> dan hanya dapat didekripsi dengan kunci privat Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleDecryptAll()}
          disabled={isDecryptingAll || records.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition cursor-pointer disabled:opacity-50 self-start"
        >
          <IconUnlock size={15} />
          <span>{isDecryptingAll ? "Mendekripsi Berkas..." : "Buka & Dekripsi Semua"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Berkas RME</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{records.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Dokumen permanen (immutable)</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
            <IconFileText size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Terbuka di Layar</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">
              {decryptedCount} <span className="text-sm font-bold text-slate-400">/ {records.length}</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Lolos verifikasi HMAC-SHA256</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <IconUnlock size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Lampiran Citra</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{totalImages}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Rontgen, USG, Lab, &amp; EKG terenkripsi</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <IconLock size={18} />
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <IconSearch
            size={15}
            className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Cari diagnosis, kode ICD-10, dokter pemeriksa, atau faskes..."
            aria-label="Cari catatan rekam medis"
            className="w-full pl-10 pr-16 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 rounded-xl border border-slate-200 focus:ring-2 focus:ring-slate-400 focus:outline-none"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-red-600 hover:underline font-bold px-1.5 py-0.5 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start">
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "LOCKED", label: "Terkunci" },
              { id: "UNLOCKED", label: "Terbuka" },
              { id: "ADDENDUM", label: "Addendum" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewFilter === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {isLoading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 text-xs font-medium">
            Memuat berkas rekam medis terenkripsi dari PostgreSQL...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-1">
            <p className="text-sm font-bold text-slate-700">
              Tidak ada catatan rekam medis ditemukan
            </p>
            <p className="text-xs text-slate-500">
              Coba ubah kata kunci pencarian atau pilih filter &ldquo;Semua&rdquo;.
            </p>
          </div>
        ) : (
          filteredRecords.map((rec) => (
            <PatientRecordCard
              key={rec.recordId}
              rec={rec}
              decryptedData={decryptedMap[rec.recordId]}
              hmacValid={hmacStatusMap[rec.recordId]}
              decryptError={decryptErrorMap[rec.recordId]}
              onDecrypt={(r) => void handleDecryptSingle(r)}
            />
          ))
        )}
      </div>
    </div>
  );
}
