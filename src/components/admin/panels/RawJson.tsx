"use client";

/** Edit a content file directly as JSON, for anything the forms don't cover. */
import { useEffect, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import type { ContentBundle, ContentKey } from "@/lib/content/types";
import { validateBundle } from "@/lib/content/validate";
import { Button, Card, Notice, cx } from "../ui";
import type { PanelProps } from "../sections";

const FILES: Array<{ key: ContentKey; label: string }> = [
  { key: "profile", label: "profile.json" },
  { key: "publications", label: "publications.json" },
  { key: "projects", label: "projects.json" },
];

export function RawJsonPanel(ctx: PanelProps) {
  const [file, setFile] = useState<ContentKey>("profile");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setText(JSON.stringify(ctx.content[file], null, 2));
    setError("");
  }, [file, ctx.content]);

  const apply = () => {
    try {
      const parsed = JSON.parse(text);
      const next = { ...ctx.content, [file]: parsed } as ContentBundle;
      const issues = validateBundle(next);
      if (issues.length) {
        setError(issues.slice(0, 5).map((i) => `${i.where} ${i.message}`).join("; "));
        return;
      }
      ctx.replaceContent(next, `Edit ${file}.json`);
      ctx.notify(`Applied your ${file}.json edits. Publish to put them live.`, "success");
      setError("");
    } catch (e) {
      setError(`That isn't valid JSON: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <Card
      title="Edit the files directly"
      description="For advanced edits. Changes are checked before they're applied, so the site can't break."
      actions={
        <Button variant="primary" icon={<Check className="h-4 w-4" />} onClick={apply}>
          Apply
        </Button>
      }
    >
      <div className="mb-3 flex gap-1.5">
        {FILES.map((f) => (
          <button
            key={f.key}
            onClick={() => setFile(f.key)}
            className={cx(
              "rounded-lg px-3 py-1.5 font-mono text-xs",
              file === f.key
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      {error && (
        <div className="mb-3">
          <Notice tone="rose" icon={<AlertTriangle className="h-4 w-4" />}>
            {error}
          </Notice>
        </div>
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="h-[65vh] w-full resize-y rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none dark:border-slate-700"
      />
    </Card>
  );
}
