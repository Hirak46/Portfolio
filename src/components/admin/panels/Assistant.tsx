"use client";

/**
 * AI assistant: describe a change in plain words (or attach your CV, a paper
 * or a screenshot) and Claude proposes the edits. You see every change and
 * apply it to the editor; publishing stays a separate step.
 */
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Send,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import type { ContentBundle } from "@/lib/content/types";
import { api } from "../api";
import { describeChanges, type ChangeLine } from "../diff";
import { fileToBase64, formatBytes, optimizeImage } from "../upload";
import { Badge, Button, Card, Notice, cx } from "../ui";
import type { PanelProps } from "../sections";

interface Proposal {
  summary: string;
  questions: string;
  operations: Array<{ description: string }>;
  failed: Array<{ description: string; error: string }>;
  issues: Array<{ where: string; message: string }>;
  result: ContentBundle;
}

interface Turn {
  id: number;
  role: "user" | "assistant";
  text: string;
  files?: string[];
  proposal?: Proposal;
  changes?: ChangeLine[];
  state?: "pending" | "applied" | "dismissed";
  error?: boolean;
}

const EXAMPLES = [
  "Update everything from my attached CV",
  "Set the citation count of SPeCTRA to 3",
  "Move the HAD-FL manuscript to publications: IEEE Transactions on Reliability, 2026",
  "Add PyTorch and TensorFlow to my programming skills",
  "Add a reviewer role for IEEE Access",
];

const MAX_ATTACH_BYTES = 3 * 1024 * 1024;

export function AssistantPanel(ctx: PanelProps) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  const ai = ctx.status?.ai;

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const next: File[] = [...files];
    for (const f of Array.from(list)) {
      const prepared = f.type.startsWith("image/") ? await optimizeImage(f) : f;
      next.push(prepared);
    }
    const total = next.reduce((n, f) => n + f.size, 0);
    if (total > MAX_ATTACH_BYTES) {
      ctx.notify("Attachments can add up to 3 MB in one message.", "error");
      return;
    }
    setFiles(next.slice(0, 5));
  };

  const send = async (text = input) => {
    if (busy || (!text.trim() && files.length === 0)) return;
    const userTurn: Turn = {
      id: Date.now(),
      role: "user",
      text: text.trim() || "Update the site from the attached file(s).",
      files: files.map((f) => f.name),
    };
    setTurns((t) => [...t, userTurn]);
    setInput("");
    const sending = files;
    setFiles([]);
    setBusy(true);
    try {
      const attachments = await Promise.all(
        sending.map(async (f) => ({
          name: f.name,
          mediaType: f.type || (f.name.endsWith(".pdf") ? "application/pdf" : "text/plain"),
          data: await fileToBase64(f),
        })),
      );
      const history = turns
        .filter((t) => !t.error)
        .map((t) => ({ role: t.role, text: t.role === "assistant" ? t.text : t.text }));
      const res = await api<Proposal & { success: true }>("ai", {
        method: "POST",
        json: { instruction: text, attachments, history, content: ctx.content },
      });
      const changes = describeChanges(ctx.content, res.result);
      setTurns((t) => [
        ...t,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: [res.summary, res.questions].filter(Boolean).join("\n\n"),
          proposal: res,
          changes,
          state: changes.length ? "pending" : undefined,
        },
      ]);
    } catch (e) {
      setTurns((t) => [
        ...t,
        { id: Date.now() + 1, role: "assistant", text: e instanceof Error ? e.message : String(e), error: true },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const apply = (turn: Turn) => {
    if (!turn.proposal) return;
    ctx.replaceContent(turn.proposal.result, "AI assistant");
    setTurns((all) => all.map((t) => (t.id === turn.id ? { ...t, state: "applied" } : t)));
    ctx.notify("Applied. Review the changes, then publish when you're happy.", "success");
  };

  return (
    <div className="space-y-4">
      {ai && !ai.configured && (
        <Notice tone="amber" icon={<AlertTriangle className="h-4 w-4" />}>
          <p className="font-medium">The AI assistant needs an Anthropic API key.</p>
          <p className="mt-1">
            Create a key at platform.claude.com (API keys), then add it in Vercel → your project → Settings →
            Environment Variables as <code className="font-mono">ANTHROPIC_API_KEY</code> and redeploy.
          </p>
        </Notice>
      )}

      <Card className="flex min-h-[60vh] flex-col p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {turns.length === 0 && (
            <div className="mx-auto max-w-xl py-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-500 text-white shadow-lg shadow-teal-500/20">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Tell me what to change</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                I can update any part of the site, and read a CV, paper or screenshot you attach. You'll see
                every change before anything goes live.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {EXAMPLES.map((e) => (
                  <button
                    key={e}
                    onClick={() => setInput(e)}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-teal-400 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:text-teal-300"
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((t) => (
            <div key={t.id} className={cx("flex", t.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={cx(
                  "max-w-[92%] rounded-2xl px-4 py-3 text-sm sm:max-w-[80%]",
                  t.role === "user"
                    ? "bg-teal-600 text-white"
                    : t.error
                      ? "bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200"
                      : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
                )}
              >
                {t.text && <p className="whitespace-pre-wrap leading-relaxed">{t.text}</p>}
                {t.files && t.files.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.files.map((f) => (
                      <span key={f} className="inline-flex items-center gap-1 rounded bg-white/20 px-1.5 py-0.5 text-xs">
                        <Paperclip className="h-3 w-3" /> {f}
                      </span>
                    ))}
                  </div>
                )}
                {t.proposal && (
                  <div className="mt-3 space-y-2">
                    {t.changes && t.changes.length > 0 ? (
                      <div className="rounded-xl bg-white p-3 dark:bg-slate-900">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Proposed changes
                        </p>
                        <ul className="space-y-1.5">
                          {t.proposal.operations.map((op, i) => (
                            <li key={i} className="flex gap-2 text-sm">
                              <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                              <span>{op.description}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {t.changes.map((c) => (
                            <Badge key={c.section} tone="slate">
                              {c.section}: {c.detail}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : (
                      !t.proposal.questions && (
                        <p className="text-xs text-slate-500">No changes were needed.</p>
                      )
                    )}
                    {t.proposal.failed.length > 0 && (
                      <Notice tone="amber">
                        Some steps couldn't be applied and were skipped:{" "}
                        {t.proposal.failed.map((f) => f.description).join("; ")}
                      </Notice>
                    )}
                    {t.proposal.issues.length > 0 && (
                      <Notice tone="rose">
                        These need fixing before you can publish:{" "}
                        {t.proposal.issues
                          .slice(0, 4)
                          .map((i) => `${i.where} ${i.message}`)
                          .join("; ")}
                      </Notice>
                    )}
                    {t.state === "pending" && (
                      <div className="flex gap-2">
                        <Button variant="primary" size="sm" icon={<Check className="h-4 w-4" />} onClick={() => apply(t)}>
                          Apply to editor
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<X className="h-4 w-4" />}
                          onClick={() =>
                            setTurns((all) => all.map((x) => (x.id === t.id ? { ...x, state: "dismissed" } : x)))
                          }
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                    {t.state === "applied" && (
                      <div className="flex items-center gap-2">
                        <Badge tone="emerald">
                          <Check className="h-3 w-3" /> Applied, not published yet
                        </Badge>
                        <Button size="sm" variant="ghost" icon={<Undo2 className="h-4 w-4" />} onClick={ctx.undo}>
                          Undo
                        </Button>
                      </div>
                    )}
                    {t.state === "dismissed" && <Badge>Dismissed</Badge>}
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
              </span>
              Reading your content and working out the changes…
            </div>
          )}
          <div ref={bottom} />
        </div>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {files.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <span
                  key={`${f.name}-${i}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800"
                >
                  {f.type.startsWith("image/") ? (
                    <ImageIcon className="h-3.5 w-3.5" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  {f.name} <span className="text-slate-400">{formatBytes(f.size)}</span>
                  <button onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <input
              ref={fileInput}
              type="file"
              hidden
              multiple
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.txt,.tex,.bib,.md"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Button
              variant="ghost"
              icon={<Paperclip className="h-5 w-5" />}
              onClick={() => fileInput.current?.click()}
              aria-label="Attach a file"
              title="Attach a CV, paper or screenshot (PDF, image or text)"
            />
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={Math.min(5, Math.max(1, input.split("\n").length))}
              placeholder="Describe a change, e.g. “Add my new IEEE Access paper…”"
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
            <Button
              variant="primary"
              icon={<Send className="h-4 w-4" />}
              loading={busy}
              disabled={!input.trim() && files.length === 0}
              onClick={() => send()}
            >
              Send
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
