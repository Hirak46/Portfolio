import { NextRequest } from "next/server";
import { CONTENT_PATHS, serializeContent } from "@/lib/content/types";
import { fail, loadContent, ok } from "@/lib/server/content";
import {
  allowedExtension,
  CV_DIR,
  expectedType,
  extensionOf,
  IMAGE_DIR,
  MAX_UPLOAD_BYTES,
  publicUrl,
  slugBase,
  sniffType,
  stamp,
  type UploadKind,
} from "@/lib/server/files";
import { commit, listFiles, type Change } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Join the uploaded pieces into the final file and commit it. When `useAs`
 * is set, the same commit also points the site at the new file (hero photo
 * or Download CV button), so the change goes live in one deploy.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const kind = body.kind as UploadKind;
    const fileName = String(body.fileName || "");
    const parts: string[] = Array.isArray(body.parts) ? body.parts.map(String) : [];
    const size = Number(body.size || 0);
    const useAs = body.useAs as "photo" | "cvPath" | undefined;

    if (kind !== "image" && kind !== "cv") return fail(new Error("Unknown upload kind"), 400);
    if (!parts.length) return fail(new Error("No file was received"), 400);
    if (size > MAX_UPLOAD_BYTES) return fail(new Error("Files can be up to 20 MB"), 413);
    const ext = extensionOf(fileName);
    if (!allowedExtension(kind, ext))
      return fail(
        new Error(
          kind === "cv"
            ? "The CV must be a PDF file."
            : "Images must be JPG, PNG, WebP, GIF or AVIF.",
        ),
        400,
      );
    const head = typeof body.head === "string" ? Buffer.from(body.head, "base64") : null;
    if (!head || sniffType(head) !== expectedType(kind, ext))
      return fail(new Error("That file's contents don't match its type."), 400);

    // Pick a path that doesn't overwrite another file.
    const dir = kind === "cv" ? CV_DIR : IMAGE_DIR;
    const existing = new Set((await listFiles(dir)).map((f) => f.name.toLowerCase()));
    let name = `${slugBase(fileName)}.${ext}`;
    if (kind === "image" || existing.has(name.toLowerCase()))
      name = `${slugBase(fileName)}-${stamp()}.${ext}`;
    const repoPath = `${dir}/${name}`;
    const url = publicUrl(repoPath);

    const changes: Change[] = [{ path: repoPath, parts }];
    let profileVersion: string | undefined;
    if (useAs === "photo" || useAs === "cvPath") {
      const { bundle } = await loadContent();
      const profile = { ...bundle.profile, [useAs]: url };
      changes.push({ path: CONTENT_PATHS.profile, text: serializeContent(profile) });
    }

    const label = kind === "cv" ? "CV" : "image";
    const result = await commit(
      changes,
      useAs
        ? `Use new ${useAs === "photo" ? "profile photo" : "CV"} ${name} (admin panel)`
        : `Upload ${label} ${name} (admin panel)`,
    );
    if (useAs) profileVersion = result.shas[CONTENT_PATHS.profile];

    return ok({
      url,
      path: repoPath,
      name,
      commit: result.commit,
      profileVersion,
    });
  } catch (e) {
    return fail(e);
  }
}
