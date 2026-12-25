import { NextRequest } from "next/server";
import {
  CONTENT_KEYS,
  CONTENT_PATHS,
  serializeContent,
  type ContentBundle,
  type ContentKey,
  type ContentVersions,
} from "@/lib/content/types";
import { normalizeBundle, validateBundle } from "@/lib/content/validate";
import { fail, loadContent, ok } from "@/lib/server/content";
import { commit, gitBlobSha, storeKind, type Change } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** Load everything the admin panel edits. */
export async function GET() {
  try {
    const { bundle, versions } = await loadContent();
    return ok({ ...bundle, versions, storage: storeKind() });
  } catch (e) {
    return fail(e);
  }
}

/**
 * Save edited content. Only files that actually changed are written, in one
 * commit. If a file changed elsewhere since it was loaded (another tab, the
 * weekly Scholar job), the save stops with 409 instead of overwriting it.
 */
export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<ContentBundle> & {
      versions?: Partial<ContentVersions>;
      message?: string;
      force?: boolean;
    };
    if (!body.profile || !body.publications || !body.projects) {
      return fail(new Error("Profile, publications and projects are all required"), 400);
    }

    const bundle = normalizeBundle(body as ContentBundle);
    const issues = validateBundle(bundle);
    if (issues.length) {
      return fail(
        new Error(
          `Fix these before publishing: ${issues
            .slice(0, 5)
            .map((i) => `${i.where} ${i.message}`)
            .join("; ")}${issues.length > 5 ? ` (and ${issues.length - 5} more)` : ""}`,
        ),
        422,
      );
    }

    const current = await loadContent();
    const changes: Change[] = [];
    const changedKeys: ContentKey[] = [];
    const conflicts: ContentKey[] = [];

    for (const key of CONTENT_KEYS) {
      const text = serializeContent(bundle[key]);
      if (text === current.raw[key]) continue;
      // Not edited in the panel (still the version it loaded): leave it alone,
      // even if it changed elsewhere meanwhile.
      if (body.versions?.[key] && gitBlobSha(Buffer.from(text)) === body.versions[key]) continue;
      if (!body.force && body.versions?.[key] && body.versions[key] !== current.versions[key]) {
        conflicts.push(key);
      }
      changes.push({ path: CONTENT_PATHS[key], text });
      changedKeys.push(key);
    }

    if (conflicts.length) {
      return Response.json(
        {
          success: false,
          conflict: true,
          error: `${conflicts.join(" and ")} changed somewhere else since you opened the admin panel. Reload to get the latest, or publish anyway to overwrite.`,
        },
        { status: 409 },
      );
    }

    if (!changes.length) {
      return ok({ message: "Nothing changed, so nothing was published.", versions: current.versions });
    }

    const summary = String(body.message || "").trim().slice(0, 120);
    const result = await commit(
      changes,
      `${summary || `Update ${changedKeys.join(", ")}`} (admin panel)`,
    );

    const versions = { ...current.versions };
    for (const key of changedKeys) versions[key] = result.shas[CONTENT_PATHS[key]];

    return ok({
      message:
        storeKind() === "local"
          ? "Saved to the files on this computer."
          : "Published. The live site updates in about a minute.",
      commit: result.commit,
      changed: changedKeys,
      versions,
    });
  } catch (e) {
    return fail(e);
  }
}
