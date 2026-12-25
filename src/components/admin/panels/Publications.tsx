"use client";

/** Publications: search, filter by type, sort, add, edit and delete. */
import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Plus, Search } from "lucide-react";
import type { Publication } from "@/lib/content/types";
import { EntryList, type FieldDef } from "../fields";
import { Badge, Button, Card, EmptyState, cx } from "../ui";
import type { PanelProps } from "../sections";

export const TYPE_OPTIONS = [
  { value: "journal", label: "Journal article" },
  { value: "conference", label: "Conference paper" },
  { value: "book-chapter", label: "Book chapter" },
];

export const PUBLICATION_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", type: "textarea", rows: 2 },
  { key: "authors", label: "Authors", type: "list", placeholder: "Add an author and press Enter", help: "In the order they appear on the paper." },
  { key: "venue", label: "Venue", type: "textarea", rows: 2, help: "Journal, conference or book, with volume and pages." },
  { key: "type", label: "Type", type: "select", options: TYPE_OPTIONS },
  { key: "year", label: "Year", type: "number" },
  { key: "citations", label: "Citations", type: "number" },
  { key: "doi", label: "DOI", type: "text", placeholder: "10.1000/xyz123", help: "Just the DOI, without https://doi.org/." },
  { key: "pdf", label: "Paper link", type: "url", placeholder: "https://…", help: "Shown as the PDF / View button." },
  { key: "impactFactor", label: "Impact factor", type: "text", placeholder: "Optional" },
  { key: "location", label: "Location", type: "text", placeholder: "Optional, e.g. for conferences" },
  { key: "award", label: "Award", type: "text", placeholder: "Optional, e.g. Best Paper Award" },
  { key: "abstract", label: "Abstract", type: "textarea", rows: 5 },
];

export function nextId(items: Array<{ id: string }>): string {
  const max = items.reduce((m, x) => Math.max(m, Number.parseInt(x.id, 10) || 0), 0);
  return String(max + 1);
}

export function newPublication(items: Publication[]): Publication {
  return {
    id: nextId(items),
    title: "",
    authors: [],
    venue: "",
    year: new Date().getFullYear(),
    citations: 0,
    pdf: "",
    doi: "",
    abstract: "",
    type: "journal",
  };
}

export function PublicationsPanel(ctx: PanelProps) {
  const pubs = ctx.content.publications;
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: pubs.length };
    for (const p of pubs) c[p.type] = (c[p.type] || 0) + 1;
    return c;
  }, [pubs]);

  // Filtered view keeps each entry's real position so edits land in the right place.
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pubs
      .map((p, index) => ({ p, index }))
      .filter(
        ({ p }) =>
          (type === "all" || p.type === type) &&
          (!q ||
            [p.title, p.venue, p.authors.join(" "), String(p.year), p.doi]
              .join(" ")
              .toLowerCase()
              .includes(q)),
      );
  }, [pubs, query, type]);

  const filtered = query.trim() !== "" || type !== "all";

  const setVisible = (next: Publication[]) => {
    if (!filtered) return ctx.update("publications", next);
    // Map edits/deletes of the filtered list back onto the full list.
    const keptIds = new Set(next.map((p) => p.id));
    const byId = new Map(next.map((p) => [p.id, p]));
    const visibleIds = new Set(visible.map((v) => v.p.id));
    const merged = pubs
      .filter((p) => !visibleIds.has(p.id) || keptIds.has(p.id))
      .map((p) => byId.get(p.id) ?? p);
    for (const p of next) if (!pubs.some((x) => x.id === p.id)) merged.push(p);
    ctx.update("publications", merged);
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, venue, year or DOI"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[{ value: "all", label: "All" }, ...TYPE_OPTIONS].map((t) => (
              <button
                key={t.value}
                onClick={() => setType(t.value)}
                className={cx(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  type === t.value
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
                )}
              >
                {t.label} <span className="opacity-70">{counts[t.value] || 0}</span>
              </button>
            ))}
          </div>
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setQuery("");
              setType("all");
              ctx.update("publications", [newPublication(pubs), ...pubs]);
              ctx.notify("Added a new publication at the top. Fill it in, then publish.", "info");
            }}
          >
            New publication
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Sort:</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => ctx.update("publications", [...pubs].sort((a, b) => b.year - a.year))}
          >
            Newest first
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => ctx.update("publications", [...pubs].sort((a, b) => b.citations - a.citations))}
          >
            Most cited first
          </Button>
          <span className="ml-auto">The site shows them in this order.</span>
        </div>
      </Card>

      {visible.length === 0 ? (
        <EmptyState icon={<BookOpen className="h-8 w-8" />} title="No publications match">
          Try another search or filter.
        </EmptyState>
      ) : (
        <EntryList
          items={visible.map((v) => v.p) as unknown as Record<string, unknown>[]}
          onChange={(v) => setVisible(v as unknown as Publication[])}
          fields={PUBLICATION_FIELDS}
          itemTitle={(p) => String(p.title || "")}
          itemSubtitle={(p) =>
            [p.year, String(p.venue || "").slice(0, 80), `${p.citations ?? 0} citations`]
              .filter(Boolean)
              .join(" · ")
          }
          newItem={() => newPublication(pubs) as unknown as Record<string, unknown>}
          addLabel="Add publication"
          extraActions={(p) => (
            <span className="hidden items-center gap-1 md:flex">
              <Badge tone={p.type === "journal" ? "teal" : p.type === "conference" ? "sky" : "amber"}>
                {TYPE_OPTIONS.find((t) => t.value === p.type)?.label || String(p.type)}
              </Badge>
              {typeof p.doi === "string" && p.doi && (
                <a
                  href={`https://doi.org/${p.doi}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  title="Open DOI"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </span>
          )}
        />
      )}
    </div>
  );
}

