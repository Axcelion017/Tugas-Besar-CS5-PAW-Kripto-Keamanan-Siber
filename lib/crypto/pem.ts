// lib/crypto/pem.ts
// Utilitas isomorfik (Node.js 24 & browser modern) untuk enkoding/dekoding PEM SPKI & PKCS#8

export const SPKI_HEADER = "-----BEGIN PUBLIC KEY-----";
export const SPKI_FOOTER = "-----END PUBLIC KEY-----";
export const PKCS8_HEADER = "-----BEGIN PRIVATE KEY-----";
export const PKCS8_FOOTER = "-----END PRIVATE KEY-----";

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodePem(derBytes: Uint8Array, header: string, footer: string): string {
  const b64 = bytesToBase64(derBytes);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `${header}\n${lines.join("\n")}\n${footer}`;
}

export function decodePem(pem: string, header: string, footer: string, label: string): Uint8Array {
  if (typeof pem !== "string") {
    throw new Error(`${label} harus berupa string PEM yang valid.`);
  }
  const trimmed = pem.trim();
  if (!trimmed.startsWith(header) || !trimmed.endsWith(footer)) {
    throw new Error(`${label} tidak memiliki penanda PEM yang sah.`);
  }
  const body = trimmed
    .slice(header.length, trimmed.length - footer.length)
    .replace(/\s+/g, "");
  if (body.length === 0 || !/^[A-Za-z0-9+/=]+$/.test(body)) {
    throw new Error(`${label} mengandung karakter base64 yang tidak valid.`);
  }
  return base64ToBytes(body);
}
