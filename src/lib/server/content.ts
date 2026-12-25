import { NextResponse } from "next/server";
import profileFallback from "@/data/profile.json";
import publicationsFallback from "@/data/publications.json";
import projectsFallback from "@/data/projects.json";
import {
  CONTENT_KEYS,
  CONTENT_PATHS,
  serializeContent,
  type ContentBundle,
  type ContentKey,
  type ContentVersions,
} from "@/lib/content/types";
import { gitBlobSha, readFile, StoreError } from "./store";
import { GitHubError } from "./github";

const FALLBACK: ContentBundle = {
  profile: profileFallback as unknown as ContentBundle["profile"],
  publications: publicationsFallback as unknown as ContentBundle["publications"],
  projects: projectsFallback as unknown as ContentBundle["projects"],
};

/** Load all three content files with the version (git SHA) of each. */
export async function loadContent(): Promise<{
  bundle: ContentBundle;
  versions: ContentVersions;
  raw: Record<ContentKey, string>;
}> {
  const results = await Promise.all(CONTENT_KEYS.map((k) => readFile(CONTENT_PATHS[k])));
  const bundle = {} as Record<ContentKey, unknown>;
  const versions = {} as ContentVersions;
  const raw = {} as Record<ContentKey, string>;
  CONTENT_KEYS.forEach((key, i) => {
    const file = results[i];
    if (file) {
      raw[key] = file.content.toString("utf-8");
      bundle[key] = JSON.parse(raw[key]);
      versions[key] = file.sha;
    } else {
      // Fall back to the copy built into this deployment.
      raw[key] = serializeContent(FALLBACK[key]);
      bundle[key] = FALLBACK[key];
      versions[key] = gitBlobSha(Buffer.from(raw[key]));
    }
  });
  return { bundle: bundle as unknown as ContentBundle, versions, raw };
}

export const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export function ok(body: Record<string, unknown>) {
  return NextResponse.json({ success: true, ...body }, { headers: NO_STORE });
}

export function fail(error: unknown, fallbackStatus = 500) {
  const status =
    error instanceof StoreError || error instanceof GitHubError
      ? error.status
      : fallbackStatus;
  const message = error instanceof Error ? error.message : String(error);
  console.error("[admin]", message);
  return NextResponse.json(
    { success: false, error: message },
    { status: status >= 400 ? status : 500, headers: NO_STORE },
  );
}
