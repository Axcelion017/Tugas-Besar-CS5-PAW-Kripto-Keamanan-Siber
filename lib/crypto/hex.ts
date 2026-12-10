// lib/crypto/hex.ts
// Utilitas validasi dan konversi heksadesimal ketat (Fail-Closed) — Single Source of Truth.
// Menolak string kosong, spasi, awalan 0x, panjang ganjil, dan karakter non-heksadesimal
// agar parseInt(..., 16) tidak pernah secara diam-diam menghasilkan NaN -> 0x00.

const STRICT_HEX_REGEX = /^[0-9a-fA-F]+$/;

export interface HexValidationOptions {
  exactBytes?: number;
  minBytes?: number;
  label?: string;
}

/**
 * Memeriksa apakah nilai merupakan string heksadesimal murni berpanjang genap.
 * Menolak karakter non-hex, spasi, awalan `0x`, panjang ganjil, atau panjang tidak sesuai.
 */
export function isValidHex(value: unknown, exactHexLength?: number): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length % 2 !== 0) return false;
  if (exactHexLength !== undefined && value.length !== exactHexLength) return false;
  return STRICT_HEX_REGEX.test(value);
}

/**
 * Memvalidasi string heksadesimal secara ketat (Fail-Closed).
 * Melempar Error bila format atau panjang byte tidak memenuhi standar kriptografi.
 */
export function assertValidHex(
  value: unknown,
  label: string,
  options: Omit<HexValidationOptions, "label"> = {}
): string {
  if (!isValidHex(value)) {
    throw new Error(
      `${label} harus berupa string heksadesimal valid berpanjang genap tanpa spasi atau awalan 0x.`
    );
  }

  const byteLength = value.length / 2;
  if (options.exactBytes !== undefined && byteLength !== options.exactBytes) {
    throw new Error(
      `${label} wajib berukuran tepat ${options.exactBytes} byte (${options.exactBytes * 2} karakter heksadesimal), diterima ${byteLength} byte.`
    );
  }

  if (options.minBytes !== undefined && byteLength < options.minBytes) {
    throw new Error(
      `${label} minimal berukuran ${options.minBytes} byte (${options.minBytes * 2} karakter heksadesimal), diterima ${byteLength} byte.`
    );
  }

  return value;
}

/**
 * Mengonversi string heksadesimal tervalidasi menjadi Uint8Array secara aman (Fail-Closed).
 */
export function hexToBuf(hex: string, options: HexValidationOptions = {}): Uint8Array {
  const validHex = assertValidHex(hex, options.label ?? "Input heksadesimal", {
    exactBytes: options.exactBytes,
    minBytes: options.minBytes,
  });

  const bytes = new Uint8Array(validHex.length / 2);
  for (let i = 0; i < validHex.length; i += 2) {
    bytes[i / 2] = Number.parseInt(validHex.substring(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Mengonversi ArrayBuffer atau Uint8Array menjadi string heksadesimal huruf kecil.
 */
export function bufToHex(buf: ArrayBuffer | Uint8Array): string {
  const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(view)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
