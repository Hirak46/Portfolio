/** Rules for the images and CV files the admin panel manages. */

export const IMAGE_DIR = "public/images";
export const CV_DIR = "public/cv";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
/** Each upload request stays under Vercel's 4.5 MB request limit. */
export const MAX_PART_BYTES = 3 * 1024 * 1024;

export type UploadKind = "image" | "cv";

const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export function extensionOf(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

/** Check the file really is what its name says, from its first bytes. */
export function sniffType(head: Buffer): string | null {
  if (head.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (
    head.subarray(0, 4).toString("latin1") === "RIFF" &&
    head.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "image/webp";
  if (head.subarray(0, 4).toString("latin1") === "GIF8") return "image/gif";
  if (head.subarray(4, 12).toString("latin1").startsWith("ftypavi")) return "image/avif";
  return null;
}

export function allowedExtension(kind: UploadKind, ext: string): boolean {
  return kind === "cv" ? ext === "pdf" : ext in IMAGE_TYPES;
}

export function expectedType(kind: UploadKind, ext: string): string {
  return kind === "cv" ? "application/pdf" : IMAGE_TYPES[ext];
}

/** A tidy, URL-safe file name: "My CV (final).pdf" -> "My_CV_final". */
export function slugBase(name: string): string {
  const base = name.replace(/\.[a-z0-9]+$/i, "");
  const slug = base
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 60);
  return slug || "file";
}

export function stamp(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
}

/** Repository path ("public/images/a.png") to site URL ("/images/a.png"). */
export function publicUrl(repoPath: string): string {
  return repoPath.replace(/^public/, "");
}

/** Site URL to repository path, or null if it isn't one of the managed folders. */
export function repoPathFromUrl(url: string): string | null {
  const clean = url.split(/[?#]/)[0];
  if (!/^\/(images|cv)\/[\w.-]+$/.test(clean)) return null;
  return `public${clean}`;
}
