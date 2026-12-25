"use client";

/**
 * Uploading from the browser. Large photos are resized first (a 12 MB phone
 * photo becomes a few hundred KB), and every file is sent in 3 MB pieces so
 * no single request goes over Vercel's 4.5 MB limit.
 */
import { api } from "./api";

const PART_SIZE = 3 * 1024 * 1024;
const MAX_SIDE = 1800;

export interface UploadResult {
  url: string;
  path: string;
  name: string;
  commit?: string;
  profileVersion?: string;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image couldn't be opened in the browser."));
    img.src = URL.createObjectURL(file);
  });
}

/** Resize and re-encode a big photo as WebP (keeps transparency). */
export async function optimizeImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1 && file.size < 800 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.88));
  URL.revokeObjectURL(img.src);
  if (!blob || blob.size >= file.size || blob.type !== "image/webp") return file;
  const base = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${base}.webp`, { type: "image/webp" });
}

async function headBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

export async function uploadFile(
  file: File,
  kind: "image" | "cv",
  options: { useAs?: "photo" | "cvPath"; onProgress?: (fraction: number) => void } = {},
): Promise<UploadResult> {
  if (file.size > 20 * 1024 * 1024) throw new Error("Files can be up to 20 MB.");
  const parts: string[] = [];
  const total = Math.max(1, Math.ceil(file.size / PART_SIZE));
  for (let i = 0; i < total; i++) {
    const chunk = file.slice(i * PART_SIZE, (i + 1) * PART_SIZE);
    const res = await api<{ part: string }>("upload/part", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: chunk,
    });
    parts.push(res.part);
    options.onProgress?.((i + 1) / (total + 1));
  }
  const result = await api<UploadResult>("upload/complete", {
    method: "POST",
    json: {
      kind,
      fileName: file.name,
      size: file.size,
      parts,
      head: await headBase64(file),
      useAs: options.useAs,
    },
  });
  options.onProgress?.(1);
  return result;
}

/** Read a file as base64 (for sending to the AI assistant). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
