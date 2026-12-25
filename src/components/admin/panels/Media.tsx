"use client";

/** Photos and CV: upload, choose which one the site uses, delete unused ones. */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api";
import { formatBytes, optimizeImage, uploadFile, type UploadResult } from "../upload";
import { Badge, Button, Card, EmptyState, Spinner, cx } from "../ui";
import type { PanelProps } from "../sections";

interface RepoFile {
  name: string;
  path: string;
  url: string;
  size: number;
  usedFor: string | null;
}

export function useFiles() {
  const [files, setFiles] = useState<{ images: RepoFile[]; cvs: RepoFile[] } | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setError("");
    try {
      const res = await api<{ images: RepoFile[]; cvs: RepoFile[] }>("files");
      setFiles({ images: res.images, cvs: res.cvs });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { files, error, refresh };
}

/** Upload button with progress. */
export function UploadButton({
  kind,
  useAs,
  label,
  onUploaded,
  onError,
  variant = "primary",
}: {
  kind: "image" | "cv";
  useAs?: "photo" | "cvPath";
  label: string;
  onUploaded: (r: UploadResult) => void;
  onError: (message: string) => void;
  variant?: "primary" | "secondary";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState("");

  const handle = async (file: File | undefined) => {
    if (!file) return;
    try {
      setProgress(0);
      let toSend = file;
      if (kind === "image") {
        setStage("Optimizing");
        toSend = await optimizeImage(file);
      }
      setStage("Uploading");
      const result = await uploadFile(toSend, kind, { useAs, onProgress: setProgress });
      onUploaded(result);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
      setStage("");
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={kind === "cv" ? "application/pdf,.pdf" : "image/jpeg,image/png,image/webp,image/gif,image/avif"}
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <Button
        variant={variant}
        icon={<Upload className="h-4 w-4" />}
        loading={progress !== null}
        onClick={() => input.current?.click()}
      >
        {progress !== null ? `${stage} ${Math.round(progress * 100)}%` : label}
      </Button>
    </>
  );
}

/** Photo / CV chooser used on the Profile page. */
export function MediaPicker({
  kind,
  value,
  onChange,
  ctx,
}: {
  kind: "photo" | "cv";
  value: string;
  onChange: (url: string) => void;
  ctx: PanelProps;
}) {
  const { files, refresh } = useFiles();
  const list = kind === "photo" ? files?.images : files?.cvs;
  const [showAll, setShowAll] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        {kind === "photo" ? (
          <div className="h-24 w-24 overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
            {value ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value} alt="Current profile photo" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="m-8 h-8 w-8 text-slate-400" />
            )}
          </div>
        ) : (
          <div className="flex h-24 w-20 items-center justify-center rounded-xl bg-rose-50 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:ring-rose-500/20">
            <FileText className="h-8 w-8 text-rose-500" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">{value || "Not set"}</p>
          <div className="flex flex-wrap gap-2">
            <UploadButton
              kind={kind === "photo" ? "image" : "cv"}
              useAs={kind === "photo" ? "photo" : "cvPath"}
              label={kind === "photo" ? "Upload new photo" : "Upload new CV (PDF)"}
              onUploaded={(r) => {
                ctx.applyUpload(kind === "photo" ? "photo" : "cvPath", r);
                refresh();
              }}
              onError={(m) => ctx.notify(m, "error")}
            />
            {value && (
              <Button
                variant="ghost"
                icon={<ExternalLink className="h-4 w-4" />}
                onClick={() => window.open(value, "_blank", "noopener")}
              >
                Open
              </Button>
            )}
            <Button variant="ghost" onClick={() => setShowAll((s) => !s)}>
              {showAll ? "Hide others" : "Choose an existing file"}
            </Button>
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {kind === "photo"
          ? "Uploading puts the new photo live straight away (big photos are resized first). Choosing an existing one takes effect when you publish."
          : "Uploading puts the new CV behind the Download CV button straight away. Choosing an existing one takes effect when you publish."}
      </p>
      {showAll && (
        <div className={cx("grid gap-2", kind === "photo" ? "grid-cols-3 sm:grid-cols-5" : "sm:grid-cols-2")}>
          {!list && <Spinner />}
          {list?.map((f) => (
            <button
              key={f.path}
              onClick={() => onChange(f.url)}
              className={cx(
                "relative overflow-hidden rounded-xl border text-left transition-colors",
                f.url === value
                  ? "border-teal-500 ring-2 ring-teal-500/30"
                  : "border-slate-200 hover:border-teal-400 dark:border-slate-700",
              )}
            >
              {kind === "photo" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt={f.name} className="aspect-square w-full object-cover" />
              ) : (
                <span className="flex items-center gap-2 p-3 text-sm">
                  <FileText className="h-4 w-4 text-rose-500" />
                  <span className="truncate">{f.name}</span>
                </span>
              )}
              {f.url === value && (
                <span className="absolute right-1.5 top-1.5 rounded-full bg-teal-600 p-0.5 text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The full Media page. */
export function MediaPanel(ctx: PanelProps) {
  const { files, error, refresh } = useFiles();
  const [deleting, setDeleting] = useState<string | null>(null);

  const remove = async (f: RepoFile) => {
    if (!window.confirm(`Delete ${f.name}? This can't be undone from the panel.`)) return;
    setDeleting(f.path);
    try {
      const res = await api<{ commit?: string }>("files", { method: "DELETE", json: { url: f.url } });
      ctx.notify(`Deleted ${f.name}.`, "success");
      if (res.commit) ctx.trackDeploy(res.commit);
      refresh();
    } catch (e) {
      ctx.notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setDeleting(null);
    }
  };

  const renderList = (list: RepoFile[] | undefined, kind: "image" | "cv") => {
    if (!list) return <Spinner />;
    if (!list.length)
      return (
        <EmptyState
          icon={kind === "image" ? <ImageIcon className="h-8 w-8" /> : <FileText className="h-8 w-8" />}
          title={kind === "image" ? "No images yet" : "No CVs yet"}
        />
      );
    return (
      <div className={cx("grid gap-3", kind === "image" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "")}>
        {list.map((f) => (
          <div
            key={f.path}
            className="group overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            {kind === "image" && (
              <div className="aspect-square bg-slate-100 dark:bg-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.name} className="h-full w-full object-cover" loading="lazy" />
              </div>
            )}
            <div className="flex items-center gap-2 p-3">
              {kind === "cv" && <FileText className="h-5 w-5 shrink-0 text-rose-500" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{f.name}</p>
                <p className="text-xs text-slate-500">{formatBytes(f.size)}</p>
              </div>
              {f.usedFor ? (
                <Badge tone="teal">
                  <Check className="h-3 w-3" /> {f.usedFor}
                </Badge>
              ) : (
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => {
                      ctx.update(kind === "image" ? "profile.photo" : "profile.cvPath", f.url);
                      ctx.notify(
                        `${f.name} will be used as your ${kind === "image" ? "profile photo" : "CV"} once you publish.`,
                        "info",
                      );
                    }}
                  >
                    Use
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={deleting === f.path}
                    onClick={() => remove(f)}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    aria-label={`Delete ${f.name}`}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <Card
        title="CV files"
        description="The PDF behind the Download CV button. Uploads go live straight away."
        actions={
          <>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" />} onClick={refresh}>
              Refresh
            </Button>
            <UploadButton
              kind="cv"
              useAs="cvPath"
              label="Upload CV"
              onUploaded={(r) => {
                ctx.applyUpload("cvPath", r);
                refresh();
              }}
              onError={(m) => ctx.notify(m, "error")}
            />
          </>
        }
      >
        {renderList(files?.cvs, "cv")}
      </Card>
      <Card
        title="Images"
        description="Photos in public/images. Big photos are resized before uploading."
        actions={
          <>
            <UploadButton
              kind="image"
              variant="secondary"
              label="Upload image"
              onUploaded={(r) => {
                ctx.notify(`Uploaded ${r.name}.`, "success");
                if (r.commit) ctx.trackDeploy(r.commit);
                refresh();
              }}
              onError={(m) => ctx.notify(m, "error")}
            />
            <UploadButton
              kind="image"
              useAs="photo"
              label="Upload profile photo"
              onUploaded={(r) => {
                ctx.applyUpload("photo", r);
                refresh();
              }}
              onError={(m) => ctx.notify(m, "error")}
            />
          </>
        }
      >
        {renderList(files?.images, "image")}
      </Card>
    </div>
  );
}
