/**
 * Checks that edited content still has the shape the public site expects,
 * so a save can never break the site's build. Used in the admin panel
 * (to show problems before publishing) and on the server (as the last guard).
 */
import {
  ContentBundle,
  PUBLICATION_TYPES,
  type Profile,
  type Project,
  type Publication,
} from "./types";

export interface ValidationIssue {
  where: string;
  message: string;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function checkStringArray(
  issues: ValidationIssue[],
  where: string,
  value: unknown,
) {
  if (!Array.isArray(value)) {
    issues.push({ where, message: "must be a list" });
    return;
  }
  value.forEach((v, i) => {
    if (typeof v !== "string")
      issues.push({ where: `${where} #${i + 1}`, message: "must be text" });
  });
}

function checkObjectArray(
  issues: ValidationIssue[],
  where: string,
  value: unknown,
  requiredText: string[],
  label: (item: Record<string, unknown>, i: number) => string,
) {
  if (!Array.isArray(value)) {
    issues.push({ where, message: "must be a list" });
    return;
  }
  value.forEach((item, i) => {
    if (!isObj(item)) {
      issues.push({ where: `${where} #${i + 1}`, message: "must be an entry" });
      return;
    }
    for (const key of requiredText) {
      if (typeof item[key] !== "string") {
        issues.push({
          where: `${where}: ${label(item, i)}`,
          message: `"${key}" must be text`,
        });
      }
    }
  });
}

const nameOf =
  (key: string) =>
  (item: Record<string, unknown>, i: number): string =>
    (typeof item[key] === "string" && (item[key] as string).trim()) ||
    `entry ${i + 1}`;

export function validateProfile(profile: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isObj(profile)) return [{ where: "Profile", message: "is missing" }];
  const p = profile as Record<string, unknown>;

  for (const key of [
    "name",
    "title",
    "tagline",
    "email",
    "location",
    "photo",
    "cvPath",
    "bio",
  ]) {
    if (typeof p[key] !== "string")
      issues.push({ where: `Profile ${key}`, message: "must be text" });
  }
  if (typeof p.name === "string" && !p.name.trim())
    issues.push({ where: "Profile name", message: "can't be empty" });

  checkStringArray(issues, "Research interests", p.interests);
  checkObjectArray(
    issues,
    "Education",
    p.education,
    ["degree", "institution", "year", "description"],
    nameOf("degree"),
  );
  if (Array.isArray(p.education)) {
    p.education.forEach((e, i) => {
      if (isObj(e) && e.thesis !== undefined)
        checkObjectArray(
          issues,
          `Education #${i + 1} thesis`,
          e.thesis,
          ["title", "venue", "status"],
          nameOf("title"),
        );
    });
  }

  if (!isObj(p.social)) issues.push({ where: "Social links", message: "missing" });

  if (!isObj(p.stats)) issues.push({ where: "Stats", message: "missing" });
  else
    for (const key of ["publications", "citations", "hIndex", "i10Index"]) {
      if (typeof p.stats[key] !== "number")
        issues.push({ where: `Stats ${key}`, message: "must be a number" });
    }

  if (!isObj(p.skills)) issues.push({ where: "Skills", message: "missing" });
  else
    for (const key of [
      "languages",
      "programming",
      "platforms",
      "tools",
      "documentation",
      "soft",
    ])
      checkStringArray(issues, `Skills ${key}`, p.skills[key]);

  checkObjectArray(
    issues,
    "Work experience",
    p.workExperience,
    ["position", "organization", "period", "description"],
    nameOf("position"),
  );
  if (!isObj(p.reviewExperience))
    issues.push({ where: "Reviewing", message: "missing" });
  else {
    checkStringArray(issues, "Reviewing journals", p.reviewExperience.journals);
    checkObjectArray(
      issues,
      "Reviewing conferences",
      p.reviewExperience.conferences,
      ["name", "fullName", "date", "location", "publisher", "role"],
      nameOf("name"),
    );
  }
  checkObjectArray(
    issues,
    "Memberships",
    p.memberships,
    ["organization", "period", "type"],
    nameOf("organization"),
  );
  checkObjectArray(
    issues,
    "Honors & awards",
    p.awards,
    ["title", "event", "date"],
    nameOf("title"),
  );
  checkStringArray(issues, "Certifications", p.certifications);
  checkStringArray(issues, "Volunteer work", p.volunteer);
  checkObjectArray(
    issues,
    "References",
    p.references,
    ["name", "position", "department", "institution", "location", "email"],
    nameOf("name"),
  );
  checkObjectArray(
    issues,
    "Manuscripts under review",
    p.manuscriptsUnderReview,
    ["kind", "title", "venue"],
    nameOf("title"),
  );
  if (Array.isArray(p.manuscriptsUnderReview)) {
    p.manuscriptsUnderReview.forEach((m, i) => {
      if (!isObj(m)) return;
      if (m.kind !== "journal" && m.kind !== "conference")
        issues.push({
          where: `Manuscript #${i + 1}`,
          message: 'kind must be "journal" or "conference"',
        });
      checkStringArray(issues, `Manuscript #${i + 1} authors`, m.authors);
    });
  }
  return issues;
}

export function validatePublications(pubs: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Array.isArray(pubs))
    return [{ where: "Publications", message: "must be a list" }];
  const ids = new Set<string>();
  pubs.forEach((pub, i) => {
    const where = `Publication #${i + 1}`;
    if (!isObj(pub)) {
      issues.push({ where, message: "must be an entry" });
      return;
    }
    const label = `${where} (${String(pub.title || "untitled").slice(0, 50)})`;
    if (typeof pub.id !== "string" || !pub.id)
      issues.push({ where: label, message: "needs an id" });
    else if (ids.has(pub.id))
      issues.push({ where: label, message: `id "${pub.id}" is used twice` });
    else ids.add(pub.id);
    for (const key of ["title", "venue", "pdf", "doi", "abstract"])
      if (typeof pub[key] !== "string")
        issues.push({ where: label, message: `"${key}" must be text` });
    if (typeof pub.title === "string" && !pub.title.trim())
      issues.push({ where: label, message: "title can't be empty" });
    if (typeof pub.year !== "number" || !Number.isFinite(pub.year))
      issues.push({ where: label, message: "year must be a number" });
    if (typeof pub.citations !== "number" || !Number.isFinite(pub.citations))
      issues.push({ where: label, message: "citations must be a number" });
    checkStringArray(issues, `${label} authors`, pub.authors);
    if (!PUBLICATION_TYPES.includes(pub.type as never))
      issues.push({
        where: label,
        message: `type must be one of ${PUBLICATION_TYPES.join(", ")}`,
      });
  });
  return issues;
}

export function validateProjects(projects: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Array.isArray(projects))
    return [{ where: "Projects", message: "must be a list" }];
  const ids = new Set<string>();
  projects.forEach((proj, i) => {
    const where = `Project #${i + 1}`;
    if (!isObj(proj)) {
      issues.push({ where, message: "must be an entry" });
      return;
    }
    const label = `${where} (${String(proj.title || "untitled").slice(0, 50)})`;
    if (typeof proj.id !== "string" || !proj.id)
      issues.push({ where: label, message: "needs an id" });
    else if (ids.has(proj.id))
      issues.push({ where: label, message: `id "${proj.id}" is used twice` });
    else ids.add(proj.id);
    for (const key of ["title", "description", "github", "date"])
      if (typeof proj[key] !== "string")
        issues.push({ where: label, message: `"${key}" must be text` });
    if (proj.demo !== null && typeof proj.demo !== "string")
      issues.push({ where: label, message: '"demo" must be a link or empty' });
    if (typeof proj.featured !== "boolean")
      issues.push({ where: label, message: '"featured" must be on or off' });
    checkStringArray(issues, `${label} technologies`, proj.technologies);
  });
  return issues;
}

export function validateBundle(bundle: Partial<ContentBundle>): ValidationIssue[] {
  return [
    ...validateProfile(bundle.profile),
    ...validatePublications(bundle.publications),
    ...validateProjects(bundle.projects),
  ];
}

/**
 * Fix small, unambiguous shape problems (numbers typed as text, a comma
 * separated author string, missing optional lists) before validating.
 */
export function normalizeBundle(bundle: ContentBundle): ContentBundle {
  const toNum = (v: unknown, fallback = 0) => {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    const n = Number(String(v ?? "").trim());
    return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : fallback;
  };
  const toList = (v: unknown): string[] =>
    Array.isArray(v)
      ? v.map((x) => String(x ?? "")).filter((x) => x.trim() !== "")
      : typeof v === "string"
        ? v
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : [];

  const profile = { ...bundle.profile } as Profile;
  for (const key of [
    "interests",
    "education",
    "workExperience",
    "memberships",
    "awards",
    "certifications",
    "volunteer",
    "references",
    "manuscriptsUnderReview",
  ] as const) {
    if (!Array.isArray(profile[key])) (profile as Record<string, unknown>)[key] = [];
  }
  profile.interests = toList(profile.interests);
  profile.certifications = toList(profile.certifications);
  profile.volunteer = toList(profile.volunteer);
  if (profile.stats && typeof profile.stats === "object") {
    profile.stats = {
      publications: toNum(profile.stats.publications),
      citations: toNum(profile.stats.citations),
      hIndex: toNum(profile.stats.hIndex),
      i10Index: toNum(profile.stats.i10Index),
    };
  }
  if (profile.skills && typeof profile.skills === "object") {
    const s = profile.skills as unknown as Record<string, unknown>;
    profile.skills = {
      languages: toList(s.languages),
      programming: toList(s.programming),
      platforms: toList(s.platforms),
      tools: toList(s.tools),
      documentation: toList(s.documentation),
      soft: toList(s.soft),
    };
  }
  if (profile.reviewExperience && typeof profile.reviewExperience === "object") {
    profile.reviewExperience = {
      journals: toList(profile.reviewExperience.journals),
      conferences: Array.isArray(profile.reviewExperience.conferences)
        ? profile.reviewExperience.conferences
        : [],
    };
  }
  profile.manuscriptsUnderReview = profile.manuscriptsUnderReview.map((m) => ({
    ...m,
    authors: toList(m.authors),
  }));

  const publications = (bundle.publications || []).map(
    (p): Publication => ({
      ...p,
      id: String(p.id ?? ""),
      authors: toList(p.authors),
      year: toNum(p.year, new Date().getFullYear()),
      citations: toNum(p.citations),
      pdf: p.pdf ?? "",
      doi: p.doi ?? "",
      abstract: p.abstract ?? "",
    }),
  );
  const projects = (bundle.projects || []).map(
    (p): Project => ({
      ...p,
      id: String(p.id ?? ""),
      technologies: toList(p.technologies),
      demo: p.demo ? String(p.demo) : null,
      image: p.image ?? "",
      featured: Boolean(p.featured),
    }),
  );
  return { profile, publications, projects };
}
