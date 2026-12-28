// lib/types/faskes.ts
// Tipe domain Fasilitas Kesehatan & Tenaga Dokter Praktik JagaMedis

export interface Faskes {
  id: string;
  kodeFaskes: string;
  nama: string;
  tipe: "Rumah Sakit" | "Klinik Pratama" | "Puskesmas";
  alamat: string;
  kota: string;
  spesialisasiList: string[];
  kategoriPenyakit: string[];
  status: "ACTIVE" | "QUARANTINED";
  kontak: string;
}

export interface AuthorizedDoctor {
  id: string;
  name: string;
  strNumber: string;
  sipNumber: string;
  specialty: string;
  hospital: string;
  faskesId: string;
  jadwal: { hari: string; jam: string }[];
  kuotaHarian: number;
  kuotaTerisi: number;
  accessStatus: "ACTIVE" | "REVOKED";
  lastAccess: string;
  fotoProfilUrl?: string;
}
