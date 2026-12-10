import { z } from "zod";
import { BasePaginationQueryShape } from "./common";

// -----------------------------------------------------------------------------
// 5. PATIENT SELF-PROFILE & FAMILY MEMBERS (PROXY PERWALIAN)
// -----------------------------------------------------------------------------
export const UpdatePatientProfileApiSchema = z
  .object({
    bloodType: z
      .enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], {
        message: "Golongan darah tidak valid (gunakan A+/A-/B+/B-/AB+/AB-/O+/O-).",
      })
      .optional(),
    allergies: z
      .array(
        z.string({ message: "Item alergi harus berupa teks." }).trim().min(1).max(80),
        { message: "allergies harus berupa array teks." }
      )
      .max(30, { message: "Maksimal 30 entri alergi." })
      .optional(),
    emergencyContactName: z
      .string({ message: "Nama kontak darurat harus berupa teks." })
      .trim()
      .min(2, { message: "Nama kontak darurat minimal 2 karakter." })
      .max(120)
      .optional(),
    emergencyContactRelation: z
      .string({ message: "Hubungan kontak darurat harus berupa teks." })
      .trim()
      .min(2, { message: "Hubungan kontak darurat minimal 2 karakter." })
      .max(50)
      .optional(),
    emergencyContactPhone: z
      .string({ message: "Nomor telepon kontak darurat harus berupa teks." })
      .trim()
      .regex(/^[0-9+\-\s]{8,20}$/, {
        message: "Format nomor kontak darurat tidak valid (8-20 digit/simbol telepon).",
      })
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Minimal satu field profil pasien wajib disertakan untuk pembaruan.",
  });

export const CreateFamilyMemberApiSchema = z.object({
  name: z
    .string({ message: "Nama lengkap anggota keluarga wajib diisi." })
    .trim()
    .min(3, { message: "Nama lengkap minimal 3 karakter." })
    .max(120, { message: "Nama lengkap maksimal 120 karakter." }),
  nik: z
    .string({ message: "NIK anggota keluarga wajib diisi." })
    .trim()
    .regex(/^\d{16}$/, { message: "NIK anggota keluarga wajib tepat 16 digit angka." }),
  relation: z.enum(["Anak", "Orang_Tua", "Pasangan", "Wali"], {
    message: "Hubungan keluarga harus salah satu dari Anak, Orang_Tua, Pasangan, atau Wali.",
  }),
  birthDate: z
    .string({ message: "Tanggal lahir wajib diisi (YYYY-MM-DD)." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Format tanggal lahir harus YYYY-MM-DD." }),
});

export const UpdateFamilyMemberApiSchema = CreateFamilyMemberApiSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Minimal satu field wajib disertakan untuk pembaruan anggota keluarga." }
);

// -----------------------------------------------------------------------------
// 6. ADMIN VERIFICATIONS (KYC / KYD), AUDIT LOGS & TROUBLE TICKETS
// -----------------------------------------------------------------------------
export const VerificationQueueQuerySchema = z.object({
  ...BasePaginationQueryShape,
  status: z
    .enum(["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"], {
      message: "Status verifikasi harus PENDING, VERIFIED, REJECTED, atau SUSPENDED.",
    })
    .optional(),
});

export const VerificationDecisionApiSchema = z
  .object({
    status: z.enum(["VERIFIED", "REJECTED"], {
      message: "Keputusan verifikasi wajib bernilai VERIFIED atau REJECTED.",
    }),
    alasanPenolakan: z
      .string({ message: "Alasan penolakan harus berupa teks." })
      .trim()
      .max(500, { message: "Alasan penolakan maksimal 500 karakter." })
      .optional(),
  })
  .refine(
    (data) =>
      data.status !== "REJECTED" ||
      (typeof data.alasanPenolakan === "string" && data.alasanPenolakan.trim().length >= 5),
    {
      path: ["alasanPenolakan"],
      message: "Alasan penolakan minimal 5 karakter wajib disertakan saat status REJECTED.",
    }
  );

export const AuditLogsQuerySchema = z.object({
  ...BasePaginationQueryShape,
  severity: z
    .enum(["INFO", "WARN", "CRITICAL"], {
      message: "Parameter severity harus INFO, WARN, atau CRITICAL.",
    })
    .optional(),
  action: z
    .enum(
      [
        "LOGIN",
        "VIEW_RME",
        "WRITE_RME",
        "IDOR_BLOCKED",
        "HMAC_VERIFIED",
        "HMAC_MISMATCH",
        "REVOKE_CONSENT",
        "QUARANTINE_FASKES",
        "BREAK_GLASS_ACCESS",
        "CHECK_IN_TRIAGE",
        "ASSIGN_DPJP",
      ],
      { message: "Parameter action audit tidak dikenali." }
    )
    .optional(),
  q: z.string({ message: "Parameter pencarian q harus berupa teks." }).trim().min(1).max(100).optional(),
  patientId: z
    .string({ message: "Parameter patientId harus berupa teks." })
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,36}$/, { message: "Format patientId tidak valid." })
    .optional(),
  from: z.string({ message: "Parameter from harus tanggal ISO valid." }).trim().optional(),
  to: z.string({ message: "Parameter to harus tanggal ISO valid." }).trim().optional(),
});

export const UpdateTroubleTicketApiSchema = z.object({
  status: z.enum(["OPEN", "INVESTIGATING", "RESOLVED"], {
    message: "Status tiket harus salah satu dari OPEN, INVESTIGATING, atau RESOLVED.",
  }),
});
