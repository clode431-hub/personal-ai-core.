/**
 * Binary data processing for Personal AI Core.
 * Handles binary files, encoding, and data conversion.
 */

export type BinaryFormat = "base64" | "hex" | "binary";

export function toBase64(data: Uint8Array): string {
  return btoa(String.fromCharCode(...data));
}

export function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

export function toHex(data: Uint8Array): string {
  return Array.from(data).map(b => b.toString(16).padStart(2, "0")).join("");
}

export function fromHex(hex: string): Uint8Array {
  const matches = hex.match(/.{1,2}/g) ?? [];
  return Uint8Array.from(matches, byte => parseInt(byte, 16));
}

export function getMimeType(extension: string): string {
  const types: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    zip: "application/zip",
    json: "application/json",
    xml: "application/xml",
    txt: "text/plain",
    html: "text/html",
    css: "text/css",
    js: "application/javascript",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    mp4: "video/mp4",
  };
  return types[extension.toLowerCase()] ?? "application/octet-stream";
}

export function isBinaryData(data: Uint8Array): boolean {
  for (let i = 0; i < Math.min(data.length, 512); i++) {
    if (data[i] === 0) return true;
  }
  return false;
}

export function getFileSignature(data: Uint8Array): string | null {
  if (data.length < 4) return null;
  const sig = toHex(data.slice(0, 4));
  const signatures: Record<string, string> = {
    "89504e47": "png",
    "ffd8ffe0": "jpg",
    "ffd8ffe1": "jpg",
    "47494638": "gif",
    "25504446": "pdf",
    "504b0304": "zip",
    "1f8b0800": "gzip",
  };
  return signatures[sig] ?? null;
}
