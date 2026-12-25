"use client";

/**
 * The admin panel: sign-in, the sidebar of sections, the editor state
 * (with undo and a draft kept in this browser), and Review & publish.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Undo2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import type { ContentBundle, ContentVersions } from "@/lib/content/types";
import { normalizeBundle, validateBundle } from "@/lib/content/validate";
import { useTheme } from "@/contexts/ThemeContext";
import { api, ApiError } from "./api";
import { changedAny, describeChanges, same, setIn } from "./diff";
import { SECTIONS, type AdminStatus, type PanelProps } from "./sections";
import { Button, Modal, Notice, Spinner, cx } from "./ui";
import type { UploadResult } from "./upload";

const DRAFT_KEY = "portfolio-admin-draft-v1";

interface Toast {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

type DeployState = { commit: string; state: "pending" | "success" | "failure" | "unknown"; url?: string; started: number };

/* --------------------------------- login -------------------------------- */

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("login", { method: "POST", json: { password } });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-white/5 p-8 text-white shadow-2xl backdrop-blur"
      >
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-300">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold">Portfolio admin</h1>
        <p className="mt-1 text-sm text-slate-400">Sign in to edit your site.</p>
        <label className="mt-6 block text-sm font-medium text-slate-300">
          Password
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/30"
          />
        </label>
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
        <Button type="submit" variant="primary" loading={busy} className="mt-6 w-full py-2.5">
          Sign in
        </Button>
        <a href="/" className="mt-4 block text-center text-sm text-slate-400 hover:text-white">
          ← Back to the site
        </a>
      </form>
    </div>
  );
}

/* ------------------------------- the panel ------------------------------ */

export default function AdminApp() {
  const { theme, toggleTheme } = useTheme();
  const [auth, setAuth] = useState<"checking" | "out" | "in">("checking");
  const [loadError, setLoadError] = useState("");
  const [original, setOriginal] = useState<ContentBundle | null>(null);
  const [content, setContent] = useState<ContentBundle | null>(null);
  const [versions, setVersions] = useState<ContentVersions | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [section, setSection] = useState("overview");
  const [navOpen, setNavOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [conflict, setConflict] = useState("");
  const [deploy, setDeploy] = useState<DeployState | null>(null);
  const [draftOffer, setDraftOffer] = useState<ContentBundle | null>(null);
  const history = useRef<Array<{ content: ContentBundle; key: string; at: number }>>([]);

  const notify = useCallback((message: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 9000 : 5000);
  }, []);

  /* ---- session ---- */
  const checkSession = useCallback(async () => {
    try {
      const s = await api<{ authenticated: boolean }>("session");
      setAuth(s.authenticated ? "in" : "out");
    } catch {
      setAuth("out");
    }
  }, []);
  useEffect(() => {
    checkSession();
    const onOut = () => setAuth("out");
    window.addEventListener("admin:signed-out", onOut);
    return () => window.removeEventListener("admin:signed-out", onOut);
  }, [checkSession]);

  /* ---- load ---- */
  const load = useCallback(async () => {
    setLoadError("");
    try {
      const res = await api<ContentBundle & { versions: ContentVersions }>("content");
      const bundle = { profile: res.profile, publications: res.publications, projects: res.projects };
      setOriginal(bundle);
      setVersions(res.versions);
      history.current = [];
      // Offer to bring back unpublished edits from an earlier visit.
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        // Only when the files haven't changed since the draft was made.
        if (saved?.content && same(saved.versions, res.versions) && !same(saved.content, bundle)) {
          setDraftOffer(saved.content);
        } else if (saved) {
          localStorage.removeItem(DRAFT_KEY);
        }
      } catch {
        /* ignore */
      }
      setContent(bundle);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
    api<AdminStatus>("status").then(setStatus).catch(() => setStatus(null));
  }, []);
  useEffect(() => {
    if (auth === "in") load();
  }, [auth, load]);

  /* ---- editing ---- */
  const contentRef = useRef<ContentBundle | null>(null);
  contentRef.current = content;

  /** Remember the state before an edit; typing in one field is one undo step. */
  const remember = (prev: ContentBundle, key: string) => {
    const last = history.current[history.current.length - 1];
    const now = Date.now();
    if (!last || last.key !== key || now - last.at > 1500) {
      history.current.push({ content: prev, key, at: now });
      if (history.current.length > 100) history.current.shift();
    } else {
      last.at = now;
    }
  };

  const update = useCallback((path: string, value: unknown) => {
    const prev = contentRef.current;
    if (!prev) return;
    remember(prev, path);
    const next = setIn(prev, path, value);
    contentRef.current = next;
    setContent(next);
  }, []);

  const replaceContent = useCallback((next: ContentBundle, label: string) => {
    const prev = contentRef.current;
    if (prev) remember(prev, label);
    contentRef.current = next;
    setContent(next);
  }, []);

  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (prev) {
      contentRef.current = prev.content;
      setContent(prev.content);
    }
  }, []);

  // Keep a draft of unpublished edits in this browser.
  useEffect(() => {
    if (!content || !original) return;
    const t = setTimeout(() => {
      if (same(content, original)) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, versions, savedAt: Date.now() }));
    }, 400);
    return () => clearTimeout(t);
  }, [content, original, versions]);

  const changes = useMemo(
    () => (content && original ? describeChanges(original, content) : []),
    [content, original],
  );
  const issues = useMemo(() => (content ? validateBundle(normalizeBundle(content)) : []), [content]);
  const dirty = changes.length > 0;

  // Warn before leaving with unpublished edits.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // Ctrl/Cmd+S opens Review & publish, Ctrl/Cmd+Z undoes outside text boxes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty) setReviewOpen(true);
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, undo]);

  /* ---- publishing ---- */
  const trackDeploy = useCallback((commit: string) => {
    setDeploy({ commit, state: "pending", started: Date.now() });
  }, []);

  useEffect(() => {
    if (!deploy || deploy.state !== "pending") return;
    if (status?.storage.kind !== "github") return;
    const t = setTimeout(async () => {
      try {
        const res = await api<{ state: DeployState["state"]; url?: string }>(
          `deploy-status?sha=${deploy.commit}`,
        );
        const timedOut = Date.now() - deploy.started > 6 * 60 * 1000;
        setDeploy((d) =>
          d && d.commit === deploy.commit
            ? { ...d, state: res.state === "pending" && timedOut ? "unknown" : res.state, url: res.url }
            : d,
        );
      } catch {
        setDeploy((d) => (d ? { ...d, state: "unknown" } : d));
      }
    }, 6000);
    return () => clearTimeout(t);
  }, [deploy, status]);

  const publish = async (force = false) => {
    if (!content || !versions) return;
    setPublishing(true);
    setConflict("");
    try {
      const res = await api<{
        message: string;
        commit?: string;
        versions: ContentVersions;
      }>("content", {
        method: "PUT",
        json: { ...content, versions, message: commitMessage, force },
      });
      const saved = normalizeBundle(content);
      setOriginal(saved);
      setContent(saved);
      setVersions(res.versions);
      history.current = [];
      localStorage.removeItem(DRAFT_KEY);
      setReviewOpen(false);
      setCommitMessage("");
      notify(res.message, "success");
      if (res.commit) trackDeploy(res.commit);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setConflict(e.message);
      else notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setPublishing(false);
    }
  };

  const applyUpload = useCallback(
    (field: "photo" | "cvPath", r: UploadResult) => {
      // The server already saved the new path; mirror it on both sides so it
      // doesn't show up as an unpublished change.
      setOriginal((o) => (o ? setIn(o, `profile.${field}`, r.url) : o));
      setContent((c) => (c ? setIn(c, `profile.${field}`, r.url) : c));
      if (r.profileVersion) setVersions((v) => (v ? { ...v, profile: r.profileVersion! } : v));
      if (r.commit) trackDeploy(r.commit);
      notify(
        field === "photo"
          ? `New profile photo uploaded (${r.name}). It goes live with the next deploy.`
          : `New CV uploaded (${r.name}). The Download CV button uses it after the next deploy.`,
        "success",
      );
    },
    [notify, trackDeploy],
  );

  const signOut = async () => {
    if (dirty && !window.confirm("You have unpublished changes. They stay saved in this browser. Sign out?")) return;
    await api("logout", { method: "POST" }).catch(() => undefined);
    setAuth("out");
  };

  /* --------------------------------- render -------------------------------- */

  if (auth === "checking")
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner className="h-8 w-8" />
      </div>
    );
  if (auth === "out") return <Login onDone={() => setAuth("in")} />;

  if (!content || !original) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 dark:bg-slate-950">
        {loadError ? (
          <>
            <Notice tone="rose" icon={<AlertTriangle className="h-4 w-4" />}>
              Couldn't load your content: {loadError}
            </Notice>
            <Button onClick={load}>Try again</Button>
          </>
        ) : (
          <>
            <Spinner className="h-8 w-8" />
            <p className="text-sm text-slate-500">Loading your content…</p>
          </>
        )}
      </div>
    );
  }

  const current = SECTIONS.find((s) => s.id === section) || SECTIONS[0];
  const ctx: PanelProps = {
    content,
    original,
    status,
    update,
    replaceContent,
    undo,
    notify,
    trackDeploy,
    applyUpload,
    goto: (id) => {
      setSection(id);
      setNavOpen(false);
      window.scrollTo({ top: 0 });
    },
  };
  const groups = [...new Set(SECTIONS.map((s) => s.group))];

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-sky-600 text-sm font-bold text-white shadow-lg shadow-teal-500/20">
          {content.profile.name?.split(" ").map((w) => w[0]).slice(0, 2).join("") || "A"}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{content.profile.name}</p>
          <p className="text-xs text-slate-500">Site admin</p>
        </div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g}</p>
            <div className="space-y-0.5">
              {SECTIONS.filter((s) => s.group === g).map((s) => {
                const Icon = s.icon;
                const changed = s.paths.length > 0 && changedAny(original, content, s.paths);
                const active = s.id === current.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => ctx.goto(s.id)}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-teal-50 font-medium text-teal-800 dark:bg-teal-500/10 dark:text-teal-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white",
                    )}
                  >
                    <Icon className={cx("h-4 w-4 shrink-0", active ? "text-teal-600 dark:text-teal-300" : "text-slate-400")} />
                    <span className="flex-1 truncate text-left">{s.label}</span>
                    {changed && <span className="h-2 w-2 rounded-full bg-amber-500" title="Unpublished changes" />}
                    {s.count && !changed && (
                      <span className="text-xs tabular-nums text-slate-400">{s.count(content)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-1 border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          onClick={() => window.open("/", "_blank", "noopener")}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <ExternalLink className="h-4 w-4" /> View live site
        </button>
        <button
          onClick={toggleTheme}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
        {nav}
      </aside>
      {navOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl dark:bg-slate-900">{nav}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold">{current.label}</h1>
              <p className="hidden truncate text-sm text-slate-500 dark:text-slate-400 sm:block">{current.description}</p>
            </div>
            <DeployPill deploy={deploy} onClose={() => setDeploy(null)} />
            {dirty && (
              <Button variant="ghost" icon={<Undo2 className="h-4 w-4" />} onClick={undo} title="Undo (Ctrl+Z)" className="hidden sm:inline-flex">
                Undo
              </Button>
            )}
            <Button
              variant="primary"
              icon={<UploadCloud className="h-4 w-4" />}
              disabled={!dirty}
              onClick={() => setReviewOpen(true)}
            >
              {dirty ? (
                <>
                  Review &amp; publish
                  <span className="rounded-full bg-white/20 px-1.5 text-xs tabular-nums">{changes.length}</span>
                </>
              ) : (
                "All published"
              )}
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          {draftOffer && (
            <div className="mb-6">
              <Notice
                tone="sky"
                icon={<Info className="h-4 w-4" />}
                action={
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        replaceContent(draftOffer, "Restore draft");
                        setDraftOffer(null);
                      }}
                    >
                      Restore
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        localStorage.removeItem(DRAFT_KEY);
                        setDraftOffer(null);
                      }}
                    >
                      Discard
                    </Button>
                  </div>
                }
              >
                You have unpublished edits from an earlier visit in this browser.
              </Notice>
            </div>
          )}
          {current.render(ctx)}
        </main>
      </div>

      {/* Review & publish */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Review & publish"
        footer={
          <>
            <Button
              variant="ghost"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                if (!window.confirm("Throw away all unpublished changes?")) return;
                history.current.push({ content, key: "discard", at: Date.now() });
                setContent(original);
                setReviewOpen(false);
                notify("Changes discarded. Undo brings them back.", "info");
              }}
            >
              Discard all
            </Button>
            <Button variant="secondary" onClick={() => setReviewOpen(false)}>
              Keep editing
            </Button>
            <Button
              variant="primary"
              icon={<UploadCloud className="h-4 w-4" />}
              loading={publishing}
              disabled={issues.length > 0 || status?.storage.ok === false}
              onClick={() => publish(false)}
            >
              Publish {changes.length} change{changes.length === 1 ? "" : "s"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {status?.storage.ok === false && (
            <Notice tone="rose" icon={<XCircle className="h-4 w-4" />}>
              {status.storage.message}
            </Notice>
          )}
          {issues.length > 0 && (
            <Notice tone="rose" icon={<AlertTriangle className="h-4 w-4" />}>
              <p className="font-medium">Fix these first, so the site keeps working:</p>
              <ul className="mt-1 list-disc pl-5">
                {issues.slice(0, 8).map((i, n) => (
                  <li key={n}>
                    {i.where} {i.message}
                  </li>
                ))}
              </ul>
            </Notice>
          )}
          {conflict && (
            <Notice
              tone="amber"
              icon={<AlertTriangle className="h-4 w-4" />}
              action={
                <div className="flex flex-col gap-1">
                  <Button size="sm" variant="primary" loading={publishing} onClick={() => publish(true)}>
                    Publish anyway
                  </Button>
                </div>
              }
            >
              {conflict}
            </Notice>
          )}
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {changes.map((c) => (
              <li key={c.section} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium">{c.section}</span>
                <span className="text-slate-500 dark:text-slate-400">{c.detail}</span>
              </li>
            ))}
          </ul>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Note for the change history <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="e.g. Add IEEE Access paper"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60"
            />
          </label>
          <p className="text-xs text-slate-500">
            {status?.storage.kind === "local"
              ? "This writes the files on this computer."
              : "This saves to GitHub; Vercel rebuilds the site and it's live in about a minute."}
          </p>
        </div>
      </Modal>

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,24rem)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg",
              t.tone === "success" && "border-emerald-200 bg-white text-slate-800 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-slate-100",
              t.tone === "error" && "border-rose-200 bg-white text-slate-800 dark:border-rose-500/30 dark:bg-slate-900 dark:text-slate-100",
              t.tone === "info" && "border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
            )}
          >
            {t.tone === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : t.tone === "error" ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            )}
            <span className="flex-1">{t.message}</span>
            <button onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} aria-label="Dismiss">
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function DeployPill({ deploy, onClose }: { deploy: DeployState | null; onClose: () => void }) {
  if (!deploy) return null;
  const map = {
    pending: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: "Publishing…", cls: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300" },
    success: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, text: "Live", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" },
    failure: { icon: <XCircle className="h-3.5 w-3.5" />, text: "Deploy failed", cls: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" },
    unknown: { icon: <Info className="h-3.5 w-3.5" />, text: "Saved, deploying", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  }[deploy.state];
  return (
    <span className={cx("hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium md:inline-flex", map.cls)}>
      {map.icon}
      {deploy.url && deploy.state === "success" ? (
        <a href={deploy.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
          {map.text}
        </a>
      ) : (
        map.text
      )}
      {deploy.state !== "pending" && (
        <button onClick={onClose} aria-label="Hide">
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
