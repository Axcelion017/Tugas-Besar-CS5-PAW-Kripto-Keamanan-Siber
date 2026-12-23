import { describe, it, expect } from "vitest";
import { PemeriksaanKlinisSchema } from "@/lib/validations/clinical";

const NILAI_DASAR_VALID = {
  subjective:
    "Pasien mengeluh nyeri kepala dan tengkuk sejak dua hari terakhir.",
  systolic: 120,
  diastolic: 80,
  heartRate: 76,
  temperature: 36.6,
  spo2: 98,
  icd10: "I10" as const,
  planPrescription: "Amlodipine 5mg 1x1 sesudah makan",
  planAction: "Edukasi diet rendah garam",
  isMedicallyConfirmed: true,
};

describe("PemeriksaanKlinisSchema — 8 kasus uji nilai batas & aturan bisnis (TP Modul 12)", () => {
  it.each<{
    nomor: number;
    kategori: string;
    masukan: Record<string, unknown>;
    harusLolos: boolean;
    fieldGalatDiharapkan?: string[];
    pesanIcd10?: string;
  }>([
    {
      nomor: 1,
      kategori: "Nilai Sah (Normal)",
      masukan: {
        ...NILAI_DASAR_VALID,
        subjective: `  ${NILAI_DASAR_VALID.subjective}  `,
        planPrescription: `  ${NILAI_DASAR_VALID.planPrescription}  `,
        planAction: `  ${NILAI_DASAR_VALID.planAction}  `,
      },
      harusLolos: true,
    },
    {
      nomor: 2,
      kategori: "Nilai Batas Bawah Sah (Lower Boundary)",
      masukan: {
        ...NILAI_DASAR_VALID,
        subjective: "Nyeri dada", // tepat 10 karakter
        systolic: 70,
        diastolic: 40,
        heartRate: 40,
        temperature: 30.0,
        spo2: 50,
        planPrescription: "Obat1", // tepat 5 karakter
        planAction: undefined,
        isMedicallyConfirmed: true,
      },
      harusLolos: true,
    },
    {
      nomor: 3,
      kategori: "Nilai Batas Atas Sah (Upper Boundary)",
      masukan: {
        ...NILAI_DASAR_VALID,
        subjective: "A".repeat(1000),
        systolic: 250,
        diastolic: 150,
        heartRate: 220,
        temperature: 45.0,
        spo2: 100,
        planPrescription: "B".repeat(500),
        planAction: "C".repeat(500),
        icd10: "I20.9",
        isMedicallyConfirmed: true,
      },
      harusLolos: true,
    },
    {
      nomor: 4,
      kategori: "Batas Bawah Ditolak (Below Min)",
      masukan: {
        ...NILAI_DASAR_VALID,
        subjective: " Demam ", // 5 karakter setelah .trim()
        systolic: 69,
        diastolic: 39,
        planPrescription: "Par", // 3 karakter
      },
      harusLolos: false,
      fieldGalatDiharapkan: [
        "diastolic",
        "planPrescription",
        "subjective",
        "systolic",
      ],
    },
    {
      nomor: 5,
      kategori: "Batas Atas Ditolak (Above Max)",
      masukan: {
        ...NILAI_DASAR_VALID,
        subjective: "A".repeat(1001),
        systolic: 251,
        temperature: 45.1,
        spo2: 101,
        planAction: "C".repeat(501),
      },
      harusLolos: false,
      fieldGalatDiharapkan: [
        "planAction",
        "spo2",
        "subjective",
        "systolic",
        "temperature",
      ],
    },
    {
      nomor: 6,
      kategori: "Tipe Data & Bilangan Bulat Tidak Sah",
      masukan: {
        ...NILAI_DASAR_VALID,
        systolic: 120.5,
        heartRate: "76",
        spo2: 98.4,
      },
      harusLolos: false,
      fieldGalatDiharapkan: ["heartRate", "spo2", "systolic"],
    },
    {
      nomor: 7,
      kategori: "Nilai Enum ICD-10 Tidak Valid",
      masukan: {
        ...NILAI_DASAR_VALID,
        icd10: "Z99.9",
      },
      harusLolos: false,
      fieldGalatDiharapkan: ["icd10"],
      pesanIcd10:
        "Kode diagnosis ICD-10 harus dipilih dari daftar rujukan diagnosis yang valid.",
    },
    {
      nomor: 8,
      kategori: "Aturan Bisnis Medikolegal Ditolak (isMedicallyConfirmed: false)",
      masukan: {
        ...NILAI_DASAR_VALID,
        isMedicallyConfirmed: false,
      },
      harusLolos: false,
      fieldGalatDiharapkan: ["isMedicallyConfirmed"],
    },
  ])(
    "Kasus $nomor — $kategori",
    ({ masukan, harusLolos, fieldGalatDiharapkan, pesanIcd10 }) => {
      const hasil = PemeriksaanKlinisSchema.safeParse(masukan);
      expect(hasil.success).toBe(harusLolos);

      if (harusLolos && hasil.success) {
        expect(hasil.data.subjective).toBe(String(masukan.subjective).trim());
        expect(hasil.data.planPrescription).toBe(
          String(masukan.planPrescription).trim()
        );
        if (masukan.planAction === undefined) {
          expect(hasil.data.planAction).toBeUndefined();
        } else {
          expect(hasil.data.planAction).toBe(String(masukan.planAction).trim());
        }
      }

      if (!harusLolos && !hasil.success && fieldGalatDiharapkan) {
        const paths = Array.from(
          new Set(hasil.error.issues.map((i) => String(i.path[0])))
        ).sort();
        expect(paths).toEqual(fieldGalatDiharapkan);

        if (pesanIcd10) {
          expect(hasil.error.issues[0]?.message).toBe(pesanIcd10);
        }
      }
    }
  );
});
