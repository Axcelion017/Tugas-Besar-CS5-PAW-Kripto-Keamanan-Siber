// prisma/fixtures/demo-users.ts
// Data akun sintetis 4-peran khusus skrip seeder database (prisma/seed.ts).
// Modul ini berada di direktori prisma/ (server/CLI only) dan tidak pernah diimpor oleh bundle klien.

import type { UserSession } from "../../lib/auth/types";

export interface DemoUserAccount extends UserSession {
  password: string;
  email: string;
}

export interface DemoUserCollection extends Array<DemoUserAccount> {
  doctor: DemoUserAccount;
  patient: DemoUserAccount;
  admin: DemoUserAccount;
  nakes: DemoUserAccount;
  pasien: DemoUserAccount;
  staf: DemoUserAccount;
}

const BASE_USERS: DemoUserAccount[] = [
  {
    id: "DOC-01",
    name: "dr. Andi Pratama, Sp.PD",
    username: "dr_andi",
    email: "dr.andi@resilio.id",
    password: process.env.SEED_DEMO_PASSWORD_NAKES || "doctor123",
    role: "nakes",
    nik: "3171011102830001",
    strNumber: "31.1.1.100.2.22.123456",
    sipNumber: "446/SIP-D/2023/001",
    specialization: "Spesialis Penyakit Dalam (DPJP)",
    faskesId: "FAS-01",
    faskesName: "RSUP Dr. Sardjito",
    status: "VERIFIED",
  },
  {
    id: "P-101",
    name: "Budi Santoso",
    username: "budi",
    email: "budi.santoso@gmail.com",
    password: process.env.SEED_DEMO_PASSWORD_PASIEN || "patient123",
    role: "pasien",
    nik: "3171012304800001",
    bloodType: "O+",
    allergies: ["Penicillin", "Aspirin"],
    phone: "081234567890",
    status: "VERIFIED",
    encryptionKeyHex: "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
  },
  {
    id: "ADM-01",
    name: "Administrator Utama",
    username: "admin",
    email: "admin.regulator@kemkes.go.id",
    password: process.env.SEED_DEMO_PASSWORD_ADMIN || "admin123",
    role: "admin",
    nik: "3171099901850099",
    status: "VERIFIED",
  },
  {
    id: "STF-01",
    name: "Ners Maya Kartika, S.Kep",
    username: "suster_maya",
    email: "maya.nurse@sardjito.id",
    password: process.env.SEED_DEMO_PASSWORD_STAF || "nurse123",
    role: "staf",
    nik: "3171028809930005",
    strNumber: "31.2.2.400.1.21.776655",
    posisiStaf: "Perawat Triase",
    faskesId: "FAS-01",
    faskesName: "RSUP Dr. Sardjito",
    status: "VERIFIED",
  },
];

const demoArray = [...BASE_USERS] as DemoUserCollection;
demoArray.doctor = demoArray[0];
demoArray.patient = demoArray[1];
demoArray.admin = demoArray[2];
demoArray.nakes = demoArray[0];
demoArray.pasien = demoArray[1];
demoArray.staf = demoArray[3];

export const DEMO_USERS: DemoUserCollection = demoArray;
