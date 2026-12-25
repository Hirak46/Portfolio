/**
 * Shapes of the site's content files in src/data/.
 * Shared by the public site, the admin panel and the admin API routes.
 */

export interface Thesis {
  title: string;
  venue: string;
  status: string;
}

export interface Education {
  degree: string;
  institution: string;
  year: string;
  description: string;
  thesis?: Thesis[];
}

export interface WorkExperience {
  position: string;
  organization: string;
  location: string;
  period: string;
  description: string;
  email?: string;
}

export interface Award {
  title: string;
  event: string;
  date: string;
  paperId?: string;
}

export interface ReviewConference {
  name: string;
  fullName: string;
  date: string;
  location: string;
  publisher: string;
  role: string;
}

export interface Membership {
  organization: string;
  period: string;
  type: string;
}

export interface Reference {
  name: string;
  position: string;
  department: string;
  institution: string;
  location: string;
  email: string;
  url?: string;
  relation?: string;
}

export interface ManuscriptUnderReview {
  kind: "journal" | "conference";
  title: string;
  authors: string[];
  venue: string;
}

export interface Skills {
  languages: string[];
  programming: string[];
  platforms: string[];
  tools: string[];
  documentation: string[];
  soft: string[];
}

export interface Profile {
  name: string;
  title: string;
  tagline: string;
  email: string;
  phone: string;
  location: string;
  photo: string;
  aboutPhoto?: string;
  cvPath: string;
  bio: string;
  interests: string[];
  education: Education[];
  social: {
    scholar: string;
    github: string;
    linkedin: string;
    orcid: string;
    researchgate: string;
  };
  scholarStats: {
    totalCitations: number;
    citationsSince2021: number;
    hIndex: number;
    hIndexSince2021: number;
    i10Index: number;
    i10IndexSince2021: number;
    lastUpdated: string;
    publications?: number;
  };
  stats: {
    publications: number;
    citations: number;
    hIndex: number;
    i10Index: number;
  };
  skills: Skills;
  workExperience: WorkExperience[];
  reviewExperience: {
    journals: string[];
    conferences: ReviewConference[];
  };
  memberships: Membership[];
  awards: Award[];
  certifications: string[];
  volunteer: string[];
  references: Reference[];
  manuscriptsUnderReview: ManuscriptUnderReview[];
  [key: string]: unknown;
}

export type PublicationType = "journal" | "conference" | "book-chapter";

export interface Publication {
  id: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  citations: number;
  pdf: string;
  doi: string;
  abstract: string;
  type: PublicationType;
  impactFactor?: string;
  location?: string;
  award?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  github: string;
  demo: string | null;
  image: string;
  featured: boolean;
  date: string;
}

export interface ContentBundle {
  profile: Profile;
  publications: Publication[];
  projects: Project[];
}

export type ContentKey = keyof ContentBundle;

export const CONTENT_KEYS: ContentKey[] = ["profile", "publications", "projects"];

/** Repository path of each content file. */
export const CONTENT_PATHS: Record<ContentKey, string> = {
  profile: "src/data/profile.json",
  publications: "src/data/publications.json",
  projects: "src/data/projects.json",
};

/** Git blob SHA of each file when it was loaded, used to detect conflicting edits. */
export type ContentVersions = Record<ContentKey, string>;

export const PUBLICATION_TYPES: PublicationType[] = [
  "journal",
  "conference",
  "book-chapter",
];

/** Serialize a content file exactly the way it is stored in the repo. */
export function serializeContent(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n";
}
