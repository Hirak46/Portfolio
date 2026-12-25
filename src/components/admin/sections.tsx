"use client";

/**
 * Every editable part of the site, one entry per page of the admin panel.
 * To add a field to the panel, add it to the matching list below.
 */
import type { ReactNode } from "react";
import {
  Award,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Braces,
  Briefcase,
  ClipboardCheck,
  FileClock,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Image as ImageIcon,
  LayoutDashboard,
  Lightbulb,
  Link2,
  Sparkles,
  User,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { ContentBundle, Profile } from "@/lib/content/types";
import { EntryList, FieldsEditor, StringList, type FieldDef } from "./fields";
import { Button, Card } from "./ui";
import type { UploadResult } from "./upload";
import { AssistantPanel } from "./panels/Assistant";
import { MediaPanel, MediaPicker } from "./panels/Media";
import { OverviewPanel } from "./panels/Overview";
import { newPublication, PublicationsPanel } from "./panels/Publications";
import { RawJsonPanel } from "./panels/RawJson";
import { ScholarSync } from "./panels/Scholar";

export interface AdminStatus {
  storage: { kind: string; ok: boolean; message: string; branch?: string };
  ai: { configured: boolean; model: string; message: string };
  auth: { usingDefaultPassword: boolean };
  environment: string;
}

export interface PanelProps {
  content: ContentBundle;
  original: ContentBundle;
  status: AdminStatus | null;
  update: (path: string, value: unknown) => void;
  replaceContent: (next: ContentBundle, label: string) => void;
  undo: () => void;
  notify: (message: string, tone?: "success" | "error" | "info") => void;
  trackDeploy: (commit: string) => void;
  applyUpload: (field: "photo" | "cvPath", result: UploadResult) => void;
  goto: (section: string) => void;
}

export interface SectionDef {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  description: string;
  /** Content paths this page edits (used to mark unsaved changes). */
  paths: string[];
  render: (ctx: PanelProps) => ReactNode;
  /** Count shown next to the label. */
  count?: (c: ContentBundle) => number;
}

type Obj = Record<string, unknown>;

/** A page that edits one list of entries inside the profile. */
function profileEntries(
  key: keyof Profile,
  fields: FieldDef[],
  title: (i: Obj) => string,
  subtitle: (i: Obj) => string,
  newItem: () => Obj,
  addLabel: string,
) {
  function ProfileEntries(ctx: PanelProps) {
    return (
      <EntryList
        items={(ctx.content.profile[key] as Obj[]) || []}
        onChange={(v) => ctx.update(`profile.${String(key)}`, v)}
        fields={fields}
        itemTitle={title}
        itemSubtitle={subtitle}
        newItem={newItem}
        addLabel={addLabel}
      />
    );
  }
  return ProfileEntries;
}

/** A page that edits a list of short texts inside the profile. */
function profileList(key: keyof Profile, title: string, placeholder: string, long = false) {
  function ProfileList(ctx: PanelProps) {
    return (
      <Card title={title}>
        <StringList
          value={(ctx.content.profile[key] as string[]) || []}
          onChange={(v) => ctx.update(`profile.${String(key)}`, v)}
          placeholder={placeholder}
          long={long}
        />
      </Card>
    );
  }
  return ProfileList;
}

const BASIC_FIELDS: FieldDef[] = [
  { key: "name", label: "Full name", type: "text" },
  { key: "title", label: "Title", type: "text", help: "The line under your name in the hero.", wide: true },
  { key: "tagline", label: "Tagline", type: "textarea", rows: 2, help: "A sentence about your research, shown in the hero." },
  { key: "bio", label: "Biography", type: "textarea", rows: 8, help: "Shown in the About section. Leave a blank line between paragraphs." },
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Phone", type: "text", help: "Not shown on the site." },
  { key: "location", label: "Location", type: "text", help: "Shown in the Contact section.", wide: true },
];

const SOCIAL_FIELDS: FieldDef[] = [
  { key: "scholar", label: "Google Scholar", type: "url", placeholder: "https://scholar.google.com/citations?user=…" },
  { key: "orcid", label: "ORCID", type: "url", placeholder: "https://orcid.org/…" },
  { key: "researchgate", label: "ResearchGate", type: "url" },
  { key: "linkedin", label: "LinkedIn", type: "url" },
  { key: "github", label: "GitHub", type: "url" },
];

const STATS_FIELDS: FieldDef[] = [
  { key: "publications", label: "Publications", type: "number" },
  { key: "citations", label: "Citations", type: "number" },
  { key: "hIndex", label: "h-index", type: "number" },
  { key: "i10Index", label: "i10-index", type: "number" },
];

const SCHOLAR_STATS_FIELDS: FieldDef[] = [
  { key: "totalCitations", label: "Total citations", type: "number" },
  { key: "citationsSince2021", label: "Citations since 2021", type: "number" },
  { key: "hIndex", label: "h-index", type: "number" },
  { key: "hIndexSince2021", label: "h-index since 2021", type: "number" },
  { key: "i10Index", label: "i10-index", type: "number" },
  { key: "i10IndexSince2021", label: "i10-index since 2021", type: "number" },
  { key: "lastUpdated", label: "Last updated", type: "text", placeholder: "YYYY-MM-DD" },
];

const SKILL_GROUPS: Array<{ key: string; label: string }> = [
  { key: "programming", label: "Programming" },
  { key: "platforms", label: "Platforms" },
  { key: "tools", label: "Tools" },
  { key: "documentation", label: "Document creation" },
  { key: "languages", label: "Languages" },
  { key: "soft", label: "Soft skills" },
];

const EDUCATION_FIELDS: FieldDef[] = [
  { key: "degree", label: "Degree", type: "text", wide: true },
  { key: "institution", label: "Institution", type: "text" },
  { key: "year", label: "Dates", type: "text", placeholder: "January 2025 - December 2026" },
  { key: "description", label: "Details", type: "textarea", rows: 3, help: "CGPA, courses and anything else." },
  {
    key: "thesis",
    label: "Thesis papers",
    type: "entries",
    fields: [
      { key: "title", label: "Title", type: "textarea", rows: 2 },
      { key: "venue", label: "Venue", type: "text" },
      { key: "status", label: "Status", type: "text", placeholder: "Under Review" },
    ],
    itemTitle: (i) => String(i.title || ""),
    newItem: () => ({ title: "", venue: "", status: "Under Review" }),
  },
];

const WORK_FIELDS: FieldDef[] = [
  { key: "position", label: "Position", type: "text" },
  { key: "organization", label: "Organization", type: "text" },
  { key: "location", label: "Location", type: "text" },
  { key: "period", label: "Dates", type: "text", placeholder: "January 2025 - Present" },
  { key: "description", label: "Description", type: "textarea", rows: 4 },
  { key: "email", label: "Contact email", type: "email", help: "Optional. Shown with the entry when set." },
];

const MANUSCRIPT_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", type: "textarea", rows: 2 },
  {
    key: "kind",
    label: "Submitted to",
    type: "select",
    options: [
      { value: "journal", label: "A journal" },
      { value: "conference", label: "A conference" },
    ],
  },
  { key: "venue", label: "Venue", type: "text", placeholder: "Brain and Behavior" },
  { key: "authors", label: "Authors", type: "list", placeholder: "Add an author and press Enter" },
];

const PROJECT_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", type: "text" },
  { key: "date", label: "Date", type: "text", placeholder: "August 2023" },
  { key: "description", label: "Description", type: "textarea", rows: 3 },
  { key: "technologies", label: "Technologies", type: "list", placeholder: "Add a technology" },
  { key: "github", label: "Code link", type: "url", placeholder: "https://github.com/…" },
  { key: "demo", label: "Demo link", type: "url", placeholder: "Optional" },
  { key: "featured", label: "Show the Featured badge", type: "toggle" },
];

const AWARD_FIELDS: FieldDef[] = [
  { key: "title", label: "Award", type: "text", wide: true },
  { key: "event", label: "Given by / event", type: "text", wide: true },
  { key: "date", label: "Date", type: "text" },
  { key: "paperId", label: "For (paper or work)", type: "text", help: "Optional." },
];

const CONFERENCE_FIELDS: FieldDef[] = [
  { key: "name", label: "Short name", type: "text", placeholder: "CISCom-2025" },
  { key: "role", label: "Role", type: "text", placeholder: "Technical Reviewer" },
  { key: "fullName", label: "Full name", type: "text", wide: true },
  { key: "date", label: "Date", type: "text" },
  { key: "location", label: "Location", type: "text" },
  { key: "publisher", label: "Publisher", type: "text", placeholder: "IEEE" },
];

const MEMBERSHIP_FIELDS: FieldDef[] = [
  { key: "organization", label: "Organization", type: "text", wide: true },
  { key: "type", label: "Membership type", type: "text" },
  { key: "period", label: "Dates", type: "text" },
];

const REFERENCE_FIELDS: FieldDef[] = [
  { key: "name", label: "Name", type: "text" },
  { key: "relation", label: "Relation to you", type: "text", placeholder: "M.Sc. Supervisor" },
  { key: "position", label: "Position", type: "text" },
  { key: "department", label: "Department", type: "text" },
  { key: "institution", label: "Institution", type: "text" },
  { key: "location", label: "Location", type: "text" },
  { key: "email", label: "Email", type: "email" },
  { key: "url", label: "Web page", type: "url" },
];

const nextId = (items: Array<{ id: string }>) =>
  String(items.reduce((m, x) => Math.max(m, Number.parseInt(x.id, 10) || 0), 0) + 1);

export const SECTIONS: SectionDef[] = [
  {
    id: "overview",
    label: "Overview",
    group: "Start",
    icon: LayoutDashboard,
    description: "What's on your site, and whether saving, uploads and the AI are working.",
    paths: [],
    render: (ctx) => <OverviewPanel {...ctx} />,
  },
  {
    id: "assistant",
    label: "AI assistant",
    group: "Start",
    icon: Sparkles,
    description: "Describe a change in plain words, or attach your CV, and review what it proposes.",
    paths: [],
    render: (ctx) => <AssistantPanel {...ctx} />,
  },
  {
    id: "profile",
    label: "Profile & hero",
    group: "About you",
    icon: User,
    description: "Your name, title, biography, contact details, photo and CV.",
    paths: ["profile.name", "profile.title", "profile.tagline", "profile.bio", "profile.email", "profile.phone", "profile.location", "profile.photo", "profile.cvPath"],
    render: (ctx) => (
      <div className="space-y-6">
        <Card title="Basics">
          <FieldsEditor
            fields={BASIC_FIELDS}
            value={ctx.content.profile}
            onChange={(v) => ctx.replaceContent({ ...ctx.content, profile: v as Profile }, "Edit profile")}
          />
        </Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Profile photo" description="Shown in the hero at the top of the site.">
            <MediaPicker kind="photo" value={ctx.content.profile.photo} onChange={(u) => ctx.update("profile.photo", u)} ctx={ctx} />
          </Card>
          <Card title="CV" description="The file behind the Download CV button.">
            <MediaPicker kind="cv" value={ctx.content.profile.cvPath} onChange={(u) => ctx.update("profile.cvPath", u)} ctx={ctx} />
          </Card>
        </div>
      </div>
    ),
  },
  {
    id: "stats",
    label: "Stats & Scholar",
    group: "About you",
    icon: BarChart3,
    description: "The numbers in the hero, and your Google Scholar figures.",
    paths: ["profile.stats", "profile.scholarStats"],
    render: (ctx) => (
      <div className="space-y-6">
        <ScholarSync {...ctx} />
        <Card title="Hero stats" description="The four counters at the top of the site.">
          <FieldsEditor
            fields={STATS_FIELDS}
            value={ctx.content.profile.stats as unknown as Obj}
            onChange={(v) => ctx.update("profile.stats", v)}
          />
          <div className="mt-3">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => ctx.update("profile.stats", { ...ctx.content.profile.stats, publications: ctx.content.publications.length })}
            >
              Set publications to {ctx.content.publications.length} (the number listed)
            </Button>
          </div>
        </Card>
        <Card title="Google Scholar figures">
          <FieldsEditor
            fields={SCHOLAR_STATS_FIELDS}
            value={ctx.content.profile.scholarStats as unknown as Obj}
            onChange={(v) => ctx.update("profile.scholarStats", v)}
          />
        </Card>
      </div>
    ),
  },
  {
    id: "interests",
    label: "Research interests",
    group: "About you",
    icon: Lightbulb,
    description: "The topic chips in the About section.",
    paths: ["profile.interests"],
    count: (c) => c.profile.interests?.length || 0,
    render: (ctx) => profileList("interests", "Research interests", "Add an interest, e.g. Federated Learning")(ctx),
  },
  {
    id: "education",
    label: "Education",
    group: "About you",
    icon: GraduationCap,
    description: "Degrees, with thesis papers for each one.",
    paths: ["profile.education"],
    count: (c) => c.profile.education?.length || 0,
    render: (ctx) =>
      profileEntries(
        "education",
        EDUCATION_FIELDS,
        (i) => String(i.degree || ""),
        (i) => [i.institution, i.year].filter(Boolean).join(" · "),
        () => ({ degree: "", institution: "", year: "", description: "", thesis: [] }),
        "Add degree",
      )(ctx),
  },
  {
    id: "skills",
    label: "Skills",
    group: "About you",
    icon: Wrench,
    description: "Grouped skills in the About section. Empty groups are hidden on the site.",
    paths: ["profile.skills"],
    render: (ctx) => (
      <div className="grid gap-6 lg:grid-cols-2">
        {SKILL_GROUPS.map((g) => (
          <Card key={g.key} title={g.label}>
            <StringList
              value={(ctx.content.profile.skills as unknown as Record<string, string[]>)?.[g.key] || []}
              onChange={(v) => ctx.update(`profile.skills.${g.key}`, v)}
              placeholder={`Add to ${g.label.toLowerCase()}`}
            />
          </Card>
        ))}
      </div>
    ),
  },
  {
    id: "social",
    label: "Social links",
    group: "About you",
    icon: Link2,
    description: "Profile links shown in the hero and Contact section.",
    paths: ["profile.social"],
    render: (ctx) => (
      <Card title="Social links">
        <FieldsEditor
          fields={SOCIAL_FIELDS}
          value={ctx.content.profile.social as unknown as Obj}
          onChange={(v) => ctx.update("profile.social", v)}
        />
      </Card>
    ),
  },
  {
    id: "publications",
    label: "Publications",
    group: "Research",
    icon: BookOpen,
    description: "Journal articles, conference papers and book chapters.",
    paths: ["publications"],
    count: (c) => c.publications.length,
    render: (ctx) => <PublicationsPanel {...ctx} />,
  },
  {
    id: "manuscripts",
    label: "Under review",
    group: "Research",
    icon: FileClock,
    description: "Manuscripts under review, listed below your publications on the site.",
    paths: ["profile.manuscriptsUnderReview"],
    count: (c) => c.profile.manuscriptsUnderReview?.length || 0,
    render: (ctx) => (
      <EntryList
        items={(ctx.content.profile.manuscriptsUnderReview as unknown as Obj[]) || []}
        onChange={(v) => ctx.update("profile.manuscriptsUnderReview", v)}
        fields={MANUSCRIPT_FIELDS}
        itemTitle={(i) => String(i.title || "")}
        itemSubtitle={(i) => `${i.kind === "conference" ? "Conference" : "Journal"} · ${i.venue || ""}`}
        newItem={() => ({ kind: "journal", title: "", authors: [], venue: "" })}
        addLabel="Add manuscript"
        extraActions={(item, index) => (
          <Button
            size="sm"
            variant="subtle"
            title="Move to Publications once it's accepted"
            onClick={() => {
              const pub = {
                ...newPublication(ctx.content.publications),
                title: String(item.title || ""),
                authors: (item.authors as string[]) || [],
                venue: String(item.venue || ""),
                type: item.kind === "conference" ? ("conference" as const) : ("journal" as const),
              };
              const remaining = ctx.content.profile.manuscriptsUnderReview.filter((_, j) => j !== index);
              ctx.replaceContent(
                {
                  ...ctx.content,
                  publications: [pub, ...ctx.content.publications],
                  profile: { ...ctx.content.profile, manuscriptsUnderReview: remaining },
                },
                "Mark manuscript published",
              );
              ctx.notify("Moved to Publications. Add the year, DOI and link there, then publish.", "success");
              ctx.goto("publications");
            }}
          >
            Published
          </Button>
        )}
      />
    ),
  },
  {
    id: "projects",
    label: "Projects",
    group: "Research",
    icon: FolderGit2,
    description: "The project cards on the site.",
    paths: ["projects"],
    count: (c) => c.projects.length,
    render: (ctx) => (
      <EntryList
        items={ctx.content.projects as unknown as Obj[]}
        onChange={(v) =>
          ctx.update(
            "projects",
            v.map((p) => ({ ...p, demo: p.demo ? p.demo : null })),
          )
        }
        fields={PROJECT_FIELDS}
        itemTitle={(i) => String(i.title || "")}
        itemSubtitle={(i) => [i.date, ((i.technologies as string[]) || []).slice(0, 4).join(", ")].filter(Boolean).join(" · ")}
        newItem={() => ({
          id: nextId(ctx.content.projects),
          title: "",
          description: "",
          technologies: [],
          github: "",
          demo: null,
          image: "",
          featured: false,
          date: "",
        })}
        addLabel="Add project"
      />
    ),
  },
  {
    id: "experience",
    label: "Work experience",
    group: "Career",
    icon: Briefcase,
    description: "Positions, newest first.",
    paths: ["profile.workExperience"],
    count: (c) => c.profile.workExperience?.length || 0,
    render: (ctx) =>
      profileEntries(
        "workExperience",
        WORK_FIELDS,
        (i) => String(i.position || ""),
        (i) => [i.organization, i.period].filter(Boolean).join(" · "),
        () => ({ position: "", organization: "", location: "", period: "", description: "", email: "" }),
        "Add position",
      )(ctx),
  },
  {
    id: "awards",
    label: "Honors & awards",
    group: "Career",
    icon: Award,
    description: "Awards, fellowships and scholarships.",
    paths: ["profile.awards"],
    count: (c) => c.profile.awards?.length || 0,
    render: (ctx) =>
      profileEntries(
        "awards",
        AWARD_FIELDS,
        (i) => String(i.title || ""),
        (i) => [i.event, i.date].filter(Boolean).join(" · "),
        () => ({ title: "", event: "", date: "", paperId: "" }),
        "Add award",
      )(ctx),
  },
  {
    id: "reviewing",
    label: "Reviewing",
    group: "Career",
    icon: ClipboardCheck,
    description: "Journals and conferences you review for.",
    paths: ["profile.reviewExperience"],
    render: (ctx) => (
      <div className="space-y-6">
        <Card title="Journals">
          <StringList
            long
            value={ctx.content.profile.reviewExperience?.journals || []}
            onChange={(v) => ctx.update("profile.reviewExperience.journals", v)}
            placeholder="Journal name (Publisher)"
          />
        </Card>
        <Card title="Conferences">
          <EntryList
            items={(ctx.content.profile.reviewExperience?.conferences as unknown as Obj[]) || []}
            onChange={(v) => ctx.update("profile.reviewExperience.conferences", v)}
            fields={CONFERENCE_FIELDS}
            itemTitle={(i) => String(i.name || i.fullName || "")}
            itemSubtitle={(i) => [i.role, i.date].filter(Boolean).join(" · ")}
            newItem={() => ({ name: "", fullName: "", date: "", location: "", publisher: "", role: "Technical Reviewer" })}
            addLabel="Add conference"
          />
        </Card>
      </div>
    ),
  },
  {
    id: "memberships",
    label: "Memberships",
    group: "Career",
    icon: Users,
    description: "Professional memberships.",
    paths: ["profile.memberships"],
    count: (c) => c.profile.memberships?.length || 0,
    render: (ctx) =>
      profileEntries(
        "memberships",
        MEMBERSHIP_FIELDS,
        (i) => String(i.organization || ""),
        (i) => [i.type, i.period].filter(Boolean).join(" · "),
        () => ({ organization: "", period: "", type: "" }),
        "Add membership",
      )(ctx),
  },
  {
    id: "certifications",
    label: "Certifications",
    group: "Career",
    icon: BadgeCheck,
    description: "One certificate per line.",
    paths: ["profile.certifications"],
    count: (c) => c.profile.certifications?.length || 0,
    render: (ctx) => profileList("certifications", "Certifications", "Certificate name and issuer", true)(ctx),
  },
  {
    id: "volunteer",
    label: "Volunteer work",
    group: "Career",
    icon: HeartHandshake,
    description: "One role per line.",
    paths: ["profile.volunteer"],
    count: (c) => c.profile.volunteer?.length || 0,
    render: (ctx) => profileList("volunteer", "Volunteer work", "Event: role", true)(ctx),
  },
  {
    id: "references",
    label: "References",
    group: "Career",
    icon: Users,
    description: "People who can speak about your work.",
    paths: ["profile.references"],
    count: (c) => c.profile.references?.length || 0,
    render: (ctx) =>
      profileEntries(
        "references",
        REFERENCE_FIELDS,
        (i) => String(i.name || ""),
        (i) => [i.relation, i.institution].filter(Boolean).join(" · "),
        () => ({ name: "", position: "", department: "", institution: "", location: "", email: "", url: "", relation: "" }),
        "Add reference",
      )(ctx),
  },
  {
    id: "media",
    label: "Photos & CV files",
    group: "Tools",
    icon: ImageIcon,
    description: "Upload photos and CVs, choose which ones the site uses, delete unused ones.",
    paths: [],
    render: (ctx) => <MediaPanel {...ctx} />,
  },
  {
    id: "json",
    label: "Edit as JSON",
    group: "Tools",
    icon: Braces,
    description: "Edit the content files directly.",
    paths: [],
    render: (ctx) => <RawJsonPanel {...ctx} />,
  },
];
