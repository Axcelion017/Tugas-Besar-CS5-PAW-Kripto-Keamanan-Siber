import { z } from "zod";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const CLINIC_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?:\s*WIB)?$/;

/**
 * Memvalidasi bahwa string YYYY-MM-DD benar-benar tanggal kalender yang sah
 * (menolak tanggal mustahil seperti 2026-02-30 atau 2026-13-01).
 */
export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  if (year < 2026 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Mengembalikan tanggal hari ini (YYYY-MM-DD) pada zona waktu resmi WIB (Asia/Jakarta).
 */
export function getTodayWibIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Skema Zod tanggal konsultasi sah (YYYY-MM-DD, kalender valid).
 */
export const AppointmentDateSchema = z
  .string({ message: "Tanggal konsultasi wajib diisi (YYYY-MM-DD)." })
  .trim()
  .regex(ISO_DATE_REGEX, { message: "Format tanggal wajib YYYY-MM-DD." })
  .refine(isValidIsoCalendarDate, {
    message: "Tanggal konsultasi tidak valid (gunakan tanggal kalender sah YYYY-MM-DD).",
  });

/**
 * Skema Zod tanggal jadwal aktif (tidak boleh mundur ke masa lalu terhadap hari ini WIB).
 */
export const FutureOrTodayAppointmentDateSchema = AppointmentDateSchema.refine(
  (dateStr) => dateStr >= getTodayWibIso(),
  {
    message: "Tanggal perubahan jadwal tidak boleh berada di masa lalu.",
  }
);

/**
 * Skema Zod jam praktik poliklinik (format HH:MM atau HH:MM WIB, rentang layanan 07:00-21:00).
 */
export const AppointmentTimeSchema = z
  .string({ message: "Jam praktik wajib diisi." })
  .trim()
  .regex(CLINIC_TIME_REGEX, {
    message: "Format jam praktik tidak valid (gunakan HH:MM atau HH:MM WIB, misal 09:00 WIB).",
  })
  .refine(
    (timeStr) => {
      const match = CLINIC_TIME_REGEX.exec(timeStr);
      if (!match) return false;
      const minutes = Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
      return minutes >= 7 * 60 && minutes <= 21 * 60;
    },
    {
      message: "Jam praktik dokter hanya tersedia pada rentang 07:00 hingga 21:00 WIB.",
    }
  );

/**
 * Skema Zod untuk Pemesanan Jadwal Konsultasi (Booking)
 */
export const BookingSchema = z.object({
  faskesId: z.string({ message: "Fasilitas kesehatan wajib dipilih." }).min(1),
  dokterId: z.string({ message: "Dokter tujuan wajib dipilih." }).min(1),
  tanggal: AppointmentDateSchema,
  jam: AppointmentTimeSchema,
  keluhanAwal: z
    .string({ message: "Keluhan awal wajib diisi." })
    .trim()
    .min(5, { message: "Keluhan awal minimal 5 karakter untuk referensi dokter." })
    .max(500, { message: "Keluhan awal maksimal 500 karakter." }),
  autoConsent: z.boolean(),
});

export type BookingInput = z.infer<typeof BookingSchema>;

/**
 * Skema Zod Sisi Server untuk Perubahan Jadwal (Reschedule) — PAW Tugas 2
 * Memastikan tanggal kalender (tidak di masa lalu) dan jam praktik tetap diperiksa di server.
 */
export const RescheduleAppointmentSchema = z.object({
  appointmentId: z
    .string({ message: "ID antrean wajib diisi." })
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,36}$/, { message: "Format ID antrean tidak valid." }),
  tanggal: FutureOrTodayAppointmentDateSchema,
  jam: AppointmentTimeSchema,
  keluhanAwal: z
    .string({ message: "Keluhan awal harus berupa teks." })
    .trim()
    .min(5, { message: "Keluhan awal minimal 5 karakter." })
    .max(500, { message: "Keluhan awal maksimal 500 karakter." })
    .optional(),
});

export type RescheduleAppointmentInput = z.infer<typeof RescheduleAppointmentSchema>;

/**
 * Skema Zod untuk Pelaporan Kendala / Tiket Sengketa Data
 */
export const TroubleTicketSchema = z.object({
  kategori: z.enum(["DATA_MISMATCH", "SYNC_FAIL", "BUG", "OTHER"], {
    message: "Pilih kategori kendala yang valid.",
  }),
  judul: z
    .string({ message: "Judul laporan kendala wajib diisi." })
    .trim()
    .min(5, { message: "Judul laporan kendala minimal 5 karakter." })
    .max(120, { message: "Judul laporan maksimal 120 karakter." }),
  deskripsi: z
    .string({ message: "Deskripsi kendala wajib diisi." })
    .trim()
    .min(10, { message: "Jelaskan permasalahan secara detail minimal 10 karakter." })
    .max(1000, { message: "Deskripsi maksimal 1.000 karakter." }),
});

export type TroubleTicketInput = z.infer<typeof TroubleTicketSchema>;

/**
 * Skema Zod untuk Pemberian Hak Akses (Consent Grant)
 */
export const ConsentGrantSchema = z.object({
  entityId: z.string({ message: "Dokter atau faskes tujuan wajib dipilih." }).min(1),
  validDays: z
    .number({ message: "Masa berlaku izin wajib ditentukan berupa angka." })
    .int()
    .min(1, { message: "Masa berlaku izin minimal 1 hari." })
    .max(90, { message: "Masa berlaku izin maksimal 90 hari." }),
});

export type ConsentGrantInput = z.infer<typeof ConsentGrantSchema>;
