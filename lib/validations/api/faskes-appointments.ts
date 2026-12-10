import { z } from "zod";
import {
  BasePaginationQueryShape,
  createBooleanQuerySchema,
} from "./common";
import {
  AppointmentDateSchema,
  AppointmentTimeSchema,
  FutureOrTodayAppointmentDateSchema,
} from "@/lib/validations/patient";

// -----------------------------------------------------------------------------
// 1. MASTER FASKES (ID AKTUAL: String @db.VarChar(32))
// -----------------------------------------------------------------------------
export const FaskesIdSchema = z
  .string({ message: "ID faskes wajib diisi." })
  .trim()
  .regex(/^[A-Za-z0-9_-]{3,32}$/, {
    message:
      "Format ID faskes tidak valid (wajib 3-32 karakter alfanumerik, tanda hubung, atau garis bawah).",
  });

export const FaskesTypeEnum = z.enum(["RUMAH_SAKIT", "KLINIK_PRATAMA", "PUSKESMAS"], {
  message: "Tipe faskes harus salah satu dari RUMAH_SAKIT, KLINIK_PRATAMA, atau PUSKESMAS.",
});

export const FaskesStatusEnum = z.enum(["ACTIVE", "QUARANTINED"], {
  message: "Status faskes harus ACTIVE atau QUARANTINED.",
});

const faskesStringListItem = (label: string) =>
  z
    .string({ message: `Item ${label} harus berupa teks.` })
    .trim()
    .min(1, { message: `Item ${label} tidak boleh kosong.` })
    .max(100, { message: `Item ${label} maksimal 100 karakter.` });

const FaskesMutableFields = {
  nama: z
    .string({ message: "Nama faskes wajib diisi." })
    .trim()
    .min(3, { message: "Nama faskes minimal 3 karakter." })
    .max(150, { message: "Nama faskes maksimal 150 karakter." }),
  tipe: FaskesTypeEnum,
  alamat: z
    .string({ message: "Alamat faskes wajib diisi." })
    .trim()
    .min(5, { message: "Alamat minimal 5 karakter." })
    .max(500, { message: "Alamat maksimal 500 karakter." }),
  kota: z
    .string({ message: "Kota faskes wajib diisi." })
    .trim()
    .min(2, { message: "Nama kota minimal 2 karakter." })
    .max(100, { message: "Nama kota maksimal 100 karakter." }),
  kontak: z
    .string({ message: "Nomor kontak faskes wajib diisi." })
    .trim()
    .min(6, { message: "Kontak minimal 6 karakter." })
    .max(50, { message: "Kontak maksimal 50 karakter." }),
};

export const CreateFaskesApiSchema = z.object({
  id: FaskesIdSchema.optional(),
  kodeFaskes: z
    .string({ message: "Kode faskes wajib diisi." })
    .trim()
    .min(3, { message: "Kode faskes minimal 3 karakter." })
    .max(50, { message: "Kode faskes maksimal 50 karakter." }),
  ...FaskesMutableFields,
  spesialisasiList: z
    .array(faskesStringListItem("spesialisasi"), {
      message: "spesialisasiList harus berupa array teks.",
    })
    .max(30, { message: "Maksimal 30 spesialisasi per faskes." })
    .default([]),
  kategoriPenyakit: z
    .array(faskesStringListItem("kategori penyakit"), {
      message: "kategoriPenyakit harus berupa array teks.",
    })
    .max(30, { message: "Maksimal 30 kategori penyakit per faskes." })
    .default([]),
});

export const UpdateFaskesApiSchema = z
  .object({
    nama: FaskesMutableFields.nama.optional(),
    tipe: FaskesMutableFields.tipe.optional(),
    alamat: FaskesMutableFields.alamat.optional(),
    kota: FaskesMutableFields.kota.optional(),
    kontak: FaskesMutableFields.kontak.optional(),
    spesialisasiList: z
      .array(faskesStringListItem("spesialisasi"), {
        message: "spesialisasiList harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 spesialisasi per faskes." })
      .optional(),
    kategoriPenyakit: z
      .array(faskesStringListItem("kategori penyakit"), {
        message: "kategoriPenyakit harus berupa array teks.",
      })
      .max(30, { message: "Maksimal 30 kategori penyakit per faskes." })
      .optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Minimal satu field harus disertakan untuk pembaruan faskes.",
  });

export const FaskesQuerySchema = z.object({
  ...BasePaginationQueryShape,
  kota: z.string({ message: "Parameter kota harus berupa teks." }).trim().min(1).max(100).optional(),
  poli: z.string({ message: "Parameter poli harus berupa teks." }).trim().min(1).max(100).optional(),
  gejala: z.string({ message: "Parameter gejala harus berupa teks." }).trim().min(1).max(100).optional(),
  tipe: FaskesTypeEnum.optional(),
  status: FaskesStatusEnum.optional(),
  q: z.string({ message: "Parameter pencarian q harus berupa teks." }).trim().min(1).max(100).optional(),
});

export const FaskesDoctorsQuerySchema = z.object({
  ...BasePaginationQueryShape,
  specialty: z
    .string({ message: "Parameter specialty harus berupa teks." })
    .trim()
    .min(1)
    .max(100)
    .optional(),
  isActive: createBooleanQuerySchema("isActive").optional(),
  q: z.string({ message: "Parameter pencarian q harus berupa teks." }).trim().min(1).max(100).optional(),
});

export const QuarantineFaskesApiSchema = z.object({
  status: FaskesStatusEnum,
  reason: z
    .string({ message: "Alasan karantina harus berupa teks." })
    .trim()
    .max(500, { message: "Alasan maksimal 500 karakter." })
    .optional(),
});

// -----------------------------------------------------------------------------
// 2. APPOINTMENTS & WORKFLOW (TERMASUK VALIDASI TANGGAL & WAKTU RESCHEDULE)
// -----------------------------------------------------------------------------
export const CreateAppointmentApiSchema = z.object({
  faskesId: z.string({ message: "faskesId wajib diisi." }).trim().min(3),
  doctorId: z.string({ message: "doctorId wajib diisi." }).trim().min(3),
  patientId: z.string({ message: "patientId harus string." }).trim().min(3).optional(),
  tanggal: AppointmentDateSchema,
  jam: AppointmentTimeSchema,
  poli: z.string({ message: "Poli harus teks." }).trim().max(100).optional(),
  keluhanAwal: z
    .string({ message: "Keluhan awal wajib diisi." })
    .trim()
    .min(5, { message: "Keluhan awal minimal 5 karakter." })
    .max(500, { message: "Keluhan awal maksimal 500 karakter." }),
  autoConsent: z.boolean({ message: "autoConsent harus boolean." }).default(true),
});

export const UpdateAppointmentApiSchema = z
  .object({
    tanggal: FutureOrTodayAppointmentDateSchema.optional(),
    jam: AppointmentTimeSchema.optional(),
    keluhanAwal: z
      .string({ message: "Keluhan awal harus berupa teks." })
      .trim()
      .min(5, { message: "Keluhan awal minimal 5 karakter." })
      .max(500, { message: "Keluhan awal maksimal 500 karakter." })
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Minimal satu field (tanggal, jam, atau keluhanAwal) wajib diisi.",
  });

export const AssignDpjpApiSchema = z.object({
  doctorId: z.string({ message: "doctorId DPJP wajib diisi." }).trim().min(3),
  consentPin: z
    .string({ message: "Kode PIN persetujuan 6-digit pasien wajib diisi." })
    .trim()
    .regex(/^\d{6}$/, { message: "Kode PIN persetujuan wajib tepat 6 digit angka." }),
});

export type CreateFaskesApiInput = z.infer<typeof CreateFaskesApiSchema>;
export type UpdateFaskesApiInput = z.infer<typeof UpdateFaskesApiSchema>;
export type FaskesQueryInput = z.infer<typeof FaskesQuerySchema>;
export type FaskesDoctorsQueryInput = z.infer<typeof FaskesDoctorsQuerySchema>;
