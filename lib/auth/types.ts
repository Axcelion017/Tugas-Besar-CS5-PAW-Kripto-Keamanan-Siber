// Shared isomorphic auth types & role normalization (safe for both Client & Server bundles).
// Zero credentials, zero secrets, zero browser-only APIs.

export type UserRole = "doctor" | "patient" | "admin" | "nakes" | "pasien" | "staf";
export type NormalizedUserRole = "nakes" | "pasien" | "admin" | "staf";

export interface UserSession {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  nik?: string;
  strNumber?: string;
  sipNumber?: string;
  specialization?: string;
  faskesId?: string;
  faskesName?: string;
  status?: "VERIFIED" | "PENDING" | "REJECTED";
  allergies?: string[];
  bloodType?: string;
  phone?: string;
  encryptionKeyHex?: string;
  posisiStaf?: "Perawat Triase" | "Staf Admisi" | "Kepala Ruangan";
}

export function normalizeRole(role: UserRole): NormalizedUserRole {
  if (role === "doctor" || role === "nakes") return "nakes";
  if (role === "patient" || role === "pasien") return "pasien";
  if (role === "staf") return "staf";
  return "admin";
}
