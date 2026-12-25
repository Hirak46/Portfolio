"use client";

/** Pull the latest numbers from Google Scholar and choose what to keep. */
import { useState } from "react";
import { GraduationCap, RefreshCw } from "lucide-react";
import type { Publication } from "@/lib/content/types";
import { api } from "../api";
import { Badge, Button, Card, Notice } from "../ui";
import type { PanelProps } from "../sections";

interface ScholarResult {
  scholarId: string;
  name: string;
  stats: {
    totalCitations: number;
    citationsSince2021: number;
    hIndex: number;
    hIndexSince2021: number;
    i10Index: number;
    i10IndexSince2021: number;
    lastUpdated: string;
  };
  publications: Array<{ title: string; citations: number; year: number; venue: string }>;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function similar(a: string, b: string): number {
  const A = new Set(norm(a).split(" "));
  const B = new Set(norm(b).split(" "));
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / Math.max(1, new Set([...A, ...B]).size);
}

function match(pubs: Publication[], title: string): Publication | undefined {
  const t = norm(title);
  return (
    pubs.find((p) => norm(p.title) === t) ||
    pubs
      .map((p) => ({ p, s: similar(p.title, title) }))
      .filter((x) => x.s >= 0.8)
      .sort((a, b) => b.s - a.s)[0]?.p
  );
}

function scholarIdFrom(url: string): string {
  return /[?&]user=([\w-]+)/.exec(url || "")?.[1] || "";
}

export function ScholarSync(ctx: PanelProps) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScholarResult | null>(null);
  const [error, setError] = useState("");
  const scholarId = scholarIdFrom(ctx.content.profile.social?.scholar);

  const fetchNow = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await api<ScholarResult>("scholar", { method: "POST", json: { scholarId } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const updates = result
    ? result.publications
        .map((s) => ({ s, p: match(ctx.content.publications, s.title) }))
        .filter((x) => x.p && x.p.citations !== x.s.citations)
    : [];
  const unknown = result
    ? result.publications.filter((s) => !match(ctx.content.publications, s.title))
    : [];

  const applyStats = () => {
    if (!result) return;
    const s = result.stats;
    ctx.update("profile.scholarStats", { ...ctx.content.profile.scholarStats, ...s });
    ctx.update("profile.stats", {
      ...ctx.content.profile.stats,
      citations: s.totalCitations,
      hIndex: s.hIndex,
      i10Index: s.i10Index,
    });
    ctx.notify("Scholar stats copied in. Publish to put them live.", "success");
  };

  const applyCitations = () => {
    const byId = new Map(updates.map((u) => [u.p!.id, u.s.citations]));
    ctx.update(
      "publications",
      ctx.content.publications.map((p) => (byId.has(p.id) ? { ...p, citations: byId.get(p.id)! } : p)),
    );
    ctx.notify(`Updated citations on ${byId.size} publications. Publish to put them live.`, "success");
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-teal-600" /> Sync from Google Scholar
        </span>
      }
      description={
        scholarId
          ? `Reads your public Scholar profile (${scholarId}). Nothing changes until you choose what to copy.`
          : "Add your Google Scholar link under Social links first."
      }
      actions={
        <Button icon={<RefreshCw className="h-4 w-4" />} loading={busy} onClick={fetchNow} disabled={!scholarId}>
          Fetch latest
        </Button>
      }
    >
      {error && <Notice tone="amber">{error}</Notice>}
      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Citations", ctx.content.profile.stats.citations, result.stats.totalCitations],
              ["h-index", ctx.content.profile.stats.hIndex, result.stats.hIndex],
              ["i10-index", ctx.content.profile.stats.i10Index, result.stats.i10Index],
            ].map(([label, now, fresh]) => (
              <div key={label as string} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">
                  {fresh as number}
                  {now !== fresh && <span className="ml-2 text-xs font-normal text-slate-400">now {now as number}</span>}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={applyStats}>
              Copy these stats
            </Button>
            {updates.length > 0 && (
              <Button variant="subtle" onClick={applyCitations}>
                Update citations on {updates.length} publications
              </Button>
            )}
          </div>
          {updates.length > 0 && (
            <ul className="space-y-1 text-sm">
              {updates.map((u) => (
                <li key={u.p!.id} className="flex justify-between gap-3">
                  <span className="truncate text-slate-600 dark:text-slate-300">{u.p!.title}</span>
                  <Badge tone="teal">
                    {u.p!.citations} → {u.s.citations}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {unknown.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">
                {unknown.length} Scholar entries don't match a publication on your site
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
                {unknown.map((u) => (
                  <li key={u.title}>
                    {u.title} {u.year ? `(${u.year})` : ""}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500">Add them under Publications if you want them on the site.</p>
            </details>
          )}
        </div>
      )}
    </Card>
  );
}
