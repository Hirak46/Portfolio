"use client";

/** Dashboard: what's on the site, and whether saving, uploads and AI are working. */
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileClock,
  FolderGit2,
  KeyRound,
  Quote,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button, Card, Notice } from "../ui";
import type { PanelProps } from "../sections";

function Stat({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: number | string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-teal-500/40"
    >
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
        {icon}
      </div>
      <p className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </button>
  );
}

function StatusRow({ ok, title, children }: { ok: boolean | null; title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      {ok === null ? (
        <span className="mt-0.5 h-5 w-5 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
      ) : ok ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
      ) : (
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{title}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{children}</p>
      </div>
    </div>
  );
}

export function OverviewPanel(ctx: PanelProps) {
  const { content, status } = ctx;
  const p = content.profile;
  const totalCitations = content.publications.reduce((n, x) => n + (x.citations || 0), 0);

  return (
    <div className="space-y-6">
      {status?.auth.usingDefaultPassword && (
        <Notice tone="amber" icon={<KeyRound className="h-4 w-4" />}>
          <p className="font-medium">You're still using the old built-in admin password.</p>
          <p className="mt-1">
            It's written in the site's public code, so anyone could sign in. Add{" "}
            <code className="font-mono">ADMIN_PASSWORD</code> with a new password in Vercel → Settings →
            Environment Variables and redeploy; the old one then stops working.
          </p>
        </Notice>
      )}

      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-900 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.photo}
            alt=""
            className="h-20 w-20 rounded-2xl object-cover ring-2 ring-white/20"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-teal-200">Welcome back</p>
            <h2 className="truncate text-2xl font-semibold">{p.name}</h2>
            <p className="mt-1 line-clamp-2 text-sm text-slate-300">{p.title}</p>
          </div>
          <div className="flex gap-2">
            <Button
              className="bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"
              icon={<ExternalLink className="h-4 w-4" />}
              onClick={() => window.open("/", "_blank", "noopener")}
            >
              View site
            </Button>
            <Button variant="primary" icon={<Sparkles className="h-4 w-4" />} onClick={() => ctx.goto("assistant")}>
              Ask the AI
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<BookOpen className="h-5 w-5" />} label="Publications" value={content.publications.length} onClick={() => ctx.goto("publications")} />
        <Stat icon={<FileClock className="h-5 w-5" />} label="Under review" value={p.manuscriptsUnderReview?.length || 0} onClick={() => ctx.goto("manuscripts")} />
        <Stat icon={<FolderGit2 className="h-5 w-5" />} label="Projects" value={content.projects.length} onClick={() => ctx.goto("projects")} />
        <Stat icon={<Quote className="h-5 w-5" />} label="Citations (site total)" value={p.stats?.citations ?? totalCitations} onClick={() => ctx.goto("stats")} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Is everything working?" description="Checked each time you open the panel.">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <StatusRow ok={status ? status.storage.ok : null} title="Saving and uploads">
              {status?.storage.message || "Checking…"}
            </StatusRow>
            <StatusRow ok={status ? status.ai.configured : null} title="AI assistant">
              {status?.ai.message || "Checking…"}
            </StatusRow>
            <StatusRow ok={status ? !status.auth.usingDefaultPassword : null} title="Admin password">
              {status
                ? status.auth.usingDefaultPassword
                  ? "Using the old built-in password. Set ADMIN_PASSWORD in Vercel."
                  : "Set in Vercel (ADMIN_PASSWORD)."
                : "Checking…"}
            </StatusRow>
          </div>
          {status?.environment === "preview" && (
            <p className="mt-2 text-xs text-slate-500">
              This is a preview deployment: saves go to its own branch, not the live site.
            </p>
          )}
        </Card>

        <Card title="How publishing works">
          <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">1</span>
              Edit any section on the left, or ask the AI assistant. Your edits are kept in this browser until you publish.
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">2</span>
              Press <strong>Review &amp; publish</strong> to see every change, then publish them together.
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">3</span>
              The site rebuilds and is live in about a minute. The bar at the top shows when it's done.
            </li>
          </ol>
          {!status?.storage.ok && status && (
            <div className="mt-4">
              <Notice tone="rose" icon={<AlertTriangle className="h-4 w-4" />}>
                Publishing won't work until saving is fixed (see the check on the left).
              </Notice>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
