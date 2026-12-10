// Fasad kompatibilitas autentikasi sisi klien & tipe bersama (tanpa kredensial/kunci hardcode).
// Tipe bersama -> lib/auth/types.ts | Cache sesi klien -> lib/client/session.ts
// Data seeder sintetis -> prisma/fixtures/demo-users.ts (server/CLI only)

export type { UserRole, NormalizedUserRole, UserSession } from "@/lib/auth/types";
export { normalizeRole } from "@/lib/auth/types";

export type { ServerSessionSyncResult } from "@/lib/client/session";
export {
  saveSession,
  getUserSession,
  getSession,
  syncSessionFromServer,
  logoutUser,
  clearSession,
  logout,
} from "@/lib/client/session";
