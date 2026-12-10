import { z } from "zod";
import { BasePaginationQueryShape } from "./common";

const StrictEvenHexSchema = (label: string, minHexChars = 32) =>
  z
    .string({ message: `${label} wajib berupa string heksadesimal valid.` })
    .regex(/^[0-9a-fA-F]+$/, { message: `${label} wajib berformat heksadesimal murni.` })
    .refine((v) => v.length % 2 === 0 && v.length >= minHexChars, {
      message: `${label} wajib berpanjang genap minimal ${minHexChars} karakter hex.`,
    });

// -----------------------------------------------------------------------------
// 3. MEDICAL RECORDS, ADDENDA, ATTACHMENTS & OUTBOX SYNC (AEAD + HMAC)
// -----------------------------------------------------------------------------
export const CreateMedicalRecordApiSchema = z.object({
  recordId: z
    .string({ message: "recordId harus string." })
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,32}$/, { message: "Format recordId tidak valid." })
    .optional(),
  patientId: z.string({ message: "patientId wajib diisi." }).trim().min(3),
  appointmentId: z.string({ message: "appointmentId harus string." }).trim().min(3).optional().nullable(),
  primaryIcd10: z
    .string({ message: "Kode ICD-10 utama wajib diisi." })
    .trim()
    .min(2, { message: "Kode ICD-10 minimal 2 karakter." })
    .max(20, { message: "Kode ICD-10 maksimal 20 karakter." }),
  diagnosisShort: z
    .string({ message: "Ringkasan diagnosis wajib diisi." })
    .trim()
    .min(3, { message: "Ringkasan diagnosis minimal 3 karakter." })
    .max(255, { message: "Ringkasan diagnosis maksimal 255 karakter." }),
  encryptedPayload: StrictEvenHexSchema("encryptedPayload", 32),
  ivHex: z
    .string({ message: "ivHex wajib 24 karakter hex (96-bit)." })
    .regex(/^[0-9a-fA-F]{24}$/, { message: "IV wajib 96-bit (24 karakter hex)." }),
  hmacDigest: z
    .string({ message: "hmacDigest wajib 64 karakter hex (SHA-256)." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "HMAC wajib 64 karakter hex." }),
});

export const CreateAddendumApiSchema = z.object({
  recordId: z
    .string({ message: "recordId harus string." })
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,32}$/, { message: "Format recordId tidak valid." })
    .optional(),
  addendumReason: z
    .string({ message: "Alasan klinis addendum wajib diisi (Permenkes 24/2022)." })
    .trim()
    .min(5, { message: "Alasan addendum minimal 5 karakter." })
    .max(500, { message: "Alasan addendum maksimal 500 karakter." }),
  primaryIcd10: z.string({ message: "primaryIcd10 harus string." }).trim().min(2).max(20).optional(),
  diagnosisShort: z.string({ message: "diagnosisShort harus string." }).trim().min(3).max(255).optional(),
  encryptedPayload: StrictEvenHexSchema("encryptedPayload", 32),
  ivHex: z
    .string({ message: "ivHex wajib 24 karakter hex (96-bit)." })
    .regex(/^[0-9a-fA-F]{24}$/, { message: "IV wajib 96-bit (24 karakter hex)." }),
  hmacDigest: z
    .string({ message: "hmacDigest wajib 64 karakter hex (SHA-256)." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "HMAC wajib 64 karakter hex." }),
});

export const CreateAttachmentApiSchema = z.object({
  title: z.string({ message: "Judul lampiran wajib diisi." }).trim().min(2).max(150),
  type: z.enum(["RONTGEN", "USG", "LAB", "EKG", "FOTO_KLINIS"], {
    message: "Tipe citra medis harus salah satu dari RONTGEN, USG, LAB, EKG, atau FOTO_KLINIS.",
  }),
  encryptedBlobHex: StrictEvenHexSchema("encryptedBlobHex", 32),
  ivHex: z
    .string({ message: "ivHex wajib 24 karakter hex (96-bit)." })
    .regex(/^[0-9a-fA-F]{24}$/, { message: "IV wajib 96-bit (24 karakter hex)." }),
  hmacDigest: z
    .string({ message: "hmacDigest wajib 64 karakter hex (SHA-256)." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "HMAC wajib 64 karakter hex." }),
  mimeType: z.string({ message: "mimeType wajib diisi." }).trim().min(3).max(50),
  binaryHmac: z
    .string({ message: "binaryHmac harus berupa 64 karakter hex." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "binaryHmac wajib 64 karakter hex." })
    .optional(),
  fileSizeBytes: z.number({ message: "fileSizeBytes harus angka bulat positif." }).int().positive().optional(),
  notes: z.string({ message: "notes harus berupa teks." }).trim().max(500).optional(),
});

export const OutboxItemApiSchema = z.object({
  recordId: z.string({ message: "recordId wajib diisi." }).trim().min(3).max(32),
  patientId: z.string({ message: "patientId wajib diisi." }).trim().min(2).max(32),
  encounterId: z.string({ message: "encounterId harus string." }).trim().optional().nullable(),
  faskesId: z.string({ message: "faskesId harus string." }).trim().optional(),
  primaryIcd10: z.string({ message: "primaryIcd10 wajib diisi." }).trim().min(1).max(20),
  diagnosisShort: z.string({ message: "diagnosisShort wajib diisi." }).trim().min(2).max(255),
  encryptedPayload: StrictEvenHexSchema("encryptedPayload", 32),
  ivHex: z
    .string({ message: "ivHex wajib 24 karakter hex (96-bit)." })
    .regex(/^[0-9a-fA-F]{24}$/, { message: "IV wajib 96-bit (24 karakter hex)." }),
  hmacDigest: z
    .string({ message: "hmacDigest wajib 64 karakter hex (SHA-256)." })
    .regex(/^[0-9a-fA-F]{64}$/, { message: "HMAC wajib 64 karakter hex." }),
  version: z.number({ message: "version wajib angka positif." }).int().min(1).default(1),
});

export const OutboxSyncApiSchema = z.object({
  items: z
    .array(OutboxItemApiSchema, { message: "items wajib berupa array berkas outbox." })
    .min(1, { message: "Minimal 1 berkas outbox diperlukan untuk sinkronisasi." })
    .max(50, { message: "Maksimal 50 berkas outbox per batch sinkronisasi." }),
});

// -----------------------------------------------------------------------------
// 4. ACCESS GRANTS, BREAK-GLASS & REFERRALS
// -----------------------------------------------------------------------------
export const CreateAccessGrantApiSchema = z.object({
  entityId: z.string({ message: "entityId dokter/faskes wajib diisi." }).trim().min(3),
  entityName: z.string({ message: "entityName harus berupa teks." }).trim().min(2).max(150).optional(),
  entityType: z.enum(["DOKTER", "FASKES"], {
    message: "entityType wajib DOKTER atau FASKES.",
  }),
  scope: z.string({ message: "scope harus berupa teks." }).trim().min(2).max(100).default("READ_RME"),
  durationHours: z
    .number({ message: "durationHours wajib berupa angka bulat." })
    .int({ message: "durationHours wajib bilangan bulat." })
    .min(1, { message: "Durasi izin minimal 1 jam." })
    .max(2160, { message: "Durasi izin maksimal 90 hari (2160 jam)." })
    .default(24),
});

export const BreakGlassApiSchema = z.object({
  patientId: z
    .string({ message: "patientId pasien darurat wajib diisi." })
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,36}$/, { message: "Format patientId tidak valid." }),
  reason: z
    .string({ message: "Indikasi klinis darurat Break-Glass wajib diisi." })
    .trim()
    .min(10, { message: "Alasan klinis darurat Break-Glass minimal 10 karakter." })
    .max(500, { message: "Alasan klinis maksimal 500 karakter." }),
});

export const ReferralUrgencyEnum = z.enum(["RUTIN", "MENDESAK", "GAWAT_DARURAT"], {
  message: "Tingkat urgensi rujukan harus RUTIN, MENDESAK, atau GAWAT_DARURAT.",
});

export const ReferralStatusEnum = z.enum(["ISSUED", "ACCEPTED", "COMPLETED", "CANCELLED"], {
  message: "Status rujukan harus ISSUED, ACCEPTED, COMPLETED, atau CANCELLED.",
});

export const CreateReferralApiSchema = z.object({
  patientId: z.string({ message: "patientId wajib diisi." }).trim().min(2).max(32),
  sourceFaskesId: z.string({ message: "sourceFaskesId harus string." }).trim().min(3).max(32).optional(),
  targetFaskesId: z.string({ message: "targetFaskesId faskes tujuan wajib diisi." }).trim().min(3).max(32),
  targetSpecialty: z
    .string({ message: "Poliklinik/spesialisasi tujuan wajib diisi." })
    .trim()
    .min(3, { message: "Spesialisasi tujuan minimal 3 karakter." })
    .max(100, { message: "Spesialisasi tujuan maksimal 100 karakter." }),
  urgency: ReferralUrgencyEnum.default("MENDESAK"),
  clinicalSummary: z
    .string({ message: "Alasan klinis & indikasi rujukan wajib diisi." })
    .trim()
    .min(10, { message: "Ringkasan klinis rujukan minimal 10 karakter." })
    .max(1000, { message: "Ringkasan klinis maksimal 1.000 karakter." }),
  diagnosisIcd10: z.string({ message: "diagnosisIcd10 harus teks." }).trim().min(2).max(20).optional(),
  validDays: z.number({ message: "validDays harus angka bulat." }).int().min(1).max(90).default(30),
});

export const UpdateReferralApiSchema = z.object({
  status: z.enum(["ACCEPTED", "COMPLETED", "CANCELLED"], {
    message: "Status pembaruan rujukan harus ACCEPTED, COMPLETED, atau CANCELLED.",
  }),
  notes: z.string({ message: "Catatan penerimaan harus berupa teks." }).trim().max(500).optional(),
  createTriageAppointment: z.boolean({ message: "createTriageAppointment harus boolean." }).default(true),
});

export const ReferralsQuerySchema = z.object({
  ...BasePaginationQueryShape,
  status: ReferralStatusEnum.optional(),
  direction: z
    .enum(["incoming", "outgoing", "all"], {
      message: "Parameter direction harus incoming, outgoing, atau all.",
    })
    .optional(),
});
