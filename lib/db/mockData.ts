// lib/db/mockData.ts
// Facade kompatibilitas mundur: tipe domain kini dikelola di lib/types/
// dan fixture seeding sintetis dipisahkan ke prisma/fixtures/seed-*.ts

export * from "../types";
export { MOCK_FASKES, MOCK_DOCTORS, MOCK_PATIENTS } from "../../prisma/fixtures/seed-master";
export {
  MOCK_APPOINTMENTS,
  MOCK_ENCRYPTED_RECORDS,
  MOCK_ACCESS_GRANTS,
} from "../../prisma/fixtures/seed-clinical";
export {
  MOCK_SECURITY_LOGS,
  MOCK_KYC_REQUESTS,
  MOCK_KYD_REQUESTS,
  MOCK_TROUBLE_TICKETS,
} from "../../prisma/fixtures/seed-admin";

export function getStorageData<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function setStorageData<T>(key: string, value: T): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Error saving to localStorage [${key}]:`, e);
    }
  }
}
