/** Describe what changed between two versions of the content, in plain words. */
import type { ContentBundle } from "@/lib/content/types";

export function getIn(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[key] : undefined),
    obj,
  );
}

export function setIn<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split(".");
  const root: any = Array.isArray(obj) ? [...(obj as any)] : { ...(obj as any) };
  let cur = root;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    const next = cur[k];
    cur[k] = Array.isArray(next) ? [...next] : { ...(next || {}) };
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
  return root;
}

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function listChange(before: unknown, after: unknown, idKey?: string): string | null {
  const a = Array.isArray(before) ? before : [];
  const b = Array.isArray(after) ? after : [];
  if (same(a, b)) return null;
  let added = 0,
    removed = 0,
    edited = 0;
  if (idKey) {
    const byId = new Map(a.map((x: any) => [String(x?.[idKey]), x]));
    const seen = new Set<string>();
    for (const item of b as any[]) {
      const id = String(item?.[idKey]);
      seen.add(id);
      if (!byId.has(id)) added++;
      else if (!same(byId.get(id), item)) edited++;
    }
    removed = [...byId.keys()].filter((id) => !seen.has(id)).length;
  } else {
    const common = Math.min(a.length, b.length);
    for (let i = 0; i < common; i++) if (!same(a[i], b[i])) edited++;
    if (b.length > a.length) added = b.length - a.length;
    else removed = a.length - b.length;
  }
  const parts = [];
  if (added) parts.push(`${added} added`);
  if (removed) parts.push(`${removed} removed`);
  if (edited) parts.push(`${edited} edited`);
  return parts.length ? parts.join(", ") : "reordered";
}

export interface ChangeLine {
  section: string;
  detail: string;
}

/** The content parts the panel tracks, with a plain label for each. */
const TRACKED: Array<{ path: string; label: string; list?: boolean; idKey?: string }> = [
  { path: "profile.name", label: "Name" },
  { path: "profile.title", label: "Title" },
  { path: "profile.tagline", label: "Tagline" },
  { path: "profile.bio", label: "Biography" },
  { path: "profile.email", label: "Email" },
  { path: "profile.phone", label: "Phone" },
  { path: "profile.location", label: "Location" },
  { path: "profile.photo", label: "Profile photo" },
  { path: "profile.cvPath", label: "CV file" },
  { path: "profile.stats", label: "Hero stats" },
  { path: "profile.scholarStats", label: "Google Scholar stats" },
  { path: "profile.interests", label: "Research interests", list: true },
  { path: "profile.education", label: "Education", list: true },
  { path: "profile.skills", label: "Skills" },
  { path: "profile.workExperience", label: "Work experience", list: true },
  { path: "profile.manuscriptsUnderReview", label: "Manuscripts under review", list: true },
  { path: "profile.awards", label: "Honors & awards", list: true },
  { path: "profile.reviewExperience", label: "Reviewing" },
  { path: "profile.memberships", label: "Memberships", list: true },
  { path: "profile.certifications", label: "Certifications", list: true },
  { path: "profile.volunteer", label: "Volunteer work", list: true },
  { path: "profile.references", label: "References", list: true },
  { path: "profile.social", label: "Social links" },
  { path: "publications", label: "Publications", list: true, idKey: "id" },
  { path: "projects", label: "Projects", list: true, idKey: "id" },
];

export function describeChanges(before: ContentBundle, after: ContentBundle): ChangeLine[] {
  const lines: ChangeLine[] = [];
  for (const t of TRACKED) {
    const a = getIn(before, t.path);
    const b = getIn(after, t.path);
    if (same(a, b)) continue;
    lines.push({
      section: t.label,
      detail: t.list ? listChange(a, b, t.idKey) || "changed" : "changed",
    });
  }
  // Anything else in profile (fields the panel doesn't name).
  const known = new Set(TRACKED.filter((t) => t.path.startsWith("profile.")).map((t) => t.path.slice(8)));
  const keys = new Set([...Object.keys(before.profile || {}), ...Object.keys(after.profile || {})]);
  for (const k of keys) {
    if (known.has(k)) continue;
    if (!same((before.profile as any)?.[k], (after.profile as any)?.[k]))
      lines.push({ section: `Profile "${k}"`, detail: "changed" });
  }
  return lines;
}

/** True when any of the given content paths differ. */
export function changedAny(before: ContentBundle, after: ContentBundle, paths: string[]): boolean {
  return paths.some((p) => !same(getIn(before, p), getIn(after, p)));
}
