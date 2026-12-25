/**
 * Where the admin panel reads and writes the repository's files.
 *
 * - "github": on Vercel (or anywhere GITHUB_TOKEN is set). Writes are commits.
 * - "local":  `npm run dev` on your own computer without GITHUB_TOKEN. Writes
 *             go straight to the files in this folder.
 * - "none":   on Vercel without GITHUB_TOKEN. Nothing can be saved.
 */
import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  checkConnection,
  commitTree,
  createBlob,
  getBlob,
  getFile,
  githubConfig,
  listDir,
  type TreeChange,
} from "./github";

export type StoreKind = "github" | "local" | "none";

export function storeKind(): StoreKind {
  if (githubConfig()) return "github";
  if (process.env.VERCEL) return "none";
  return "local";
}

export class StoreError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

const NOT_CONFIGURED =
  "Saving isn't set up: add GITHUB_TOKEN (and GITHUB_OWNER, GITHUB_REPO) in Vercel → Settings → Environment Variables, then redeploy.";

/** Same SHA git uses for a file, so local and GitHub versions compare alike. */
export function gitBlobSha(data: Buffer): string {
  return createHash("sha1")
    .update(`blob ${data.length}\0`)
    .update(data)
    .digest("hex");
}

const ROOT = process.cwd();

function safeLocalPath(repoPath: string): string {
  const full = path.resolve(ROOT, repoPath);
  if (!full.startsWith(ROOT + path.sep)) throw new StoreError("Bad path", 400);
  return full;
}

export async function readFile(
  repoPath: string,
): Promise<{ content: Buffer; sha: string } | null> {
  const kind = storeKind();
  if (kind === "github") return getFile(githubConfig()!, repoPath);
  // "none" can still read the files bundled with the deployment.
  try {
    const content = await fs.readFile(safeLocalPath(repoPath));
    return { content, sha: gitBlobSha(content) };
  } catch {
    return null;
  }
}

export async function listFiles(
  dir: string,
): Promise<Array<{ name: string; path: string; size: number }>> {
  if (storeKind() === "github") return listDir(githubConfig()!, dir);
  try {
    const entries = await fs.readdir(safeLocalPath(dir), { withFileTypes: true });
    const files = [];
    for (const e of entries) {
      if (!e.isFile()) continue;
      const p = `${dir}/${e.name}`;
      const stat = await fs.stat(safeLocalPath(p));
      files.push({ name: e.name, path: p, size: stat.size });
    }
    return files;
  } catch {
    return [];
  }
}

/* ----------------------------- uploads ----------------------------- */

const LOCAL_PARTS = path.join(os.tmpdir(), "portfolio-admin-parts");

/**
 * Store one piece of an upload and return an id for it. Pieces keep each
 * request under Vercel's 4.5 MB body limit; `commit` joins them again.
 */
export async function stagePart(data: Buffer): Promise<string> {
  const kind = storeKind();
  if (kind === "none") throw new StoreError(NOT_CONFIGURED, 503);
  if (kind === "github") return `gh:${await createBlob(githubConfig()!, data)}`;
  await fs.mkdir(LOCAL_PARTS, { recursive: true });
  const id = randomUUID();
  await fs.writeFile(path.join(LOCAL_PARTS, id), data);
  return `local:${id}`;
}

async function joinParts(parts: string[]): Promise<Buffer> {
  const buffers: Buffer[] = [];
  for (const part of parts) {
    if (part.startsWith("gh:")) {
      buffers.push(await getBlob(githubConfig()!, part.slice(3)));
    } else if (part.startsWith("local:") && /^[\w-]+$/.test(part.slice(6))) {
      buffers.push(await fs.readFile(path.join(LOCAL_PARTS, part.slice(6))));
    } else {
      throw new StoreError("Unknown upload piece", 400);
    }
  }
  return Buffer.concat(buffers);
}

/* ----------------------------- commits ----------------------------- */

export type Change =
  | { path: string; text: string }
  | { path: string; parts: string[] }
  | { path: string; remove: true };

export interface CommitResult {
  commit?: string;
  /** New git SHA of every written file (absent for removed ones). */
  shas: Record<string, string>;
}

export async function commit(changes: Change[], message: string): Promise<CommitResult> {
  const kind = storeKind();
  if (kind === "none") throw new StoreError(NOT_CONFIGURED, 503);
  const shas: Record<string, string> = {};

  if (kind === "github") {
    const cfg = githubConfig()!;
    const tree: TreeChange[] = [];
    for (const c of changes) {
      if ("remove" in c) {
        tree.push({ path: c.path, remove: true });
      } else if ("text" in c) {
        const buf = Buffer.from(c.text, "utf-8");
        const sha = await createBlob(cfg, buf);
        shas[c.path] = sha;
        tree.push({ path: c.path, blobSha: sha });
      } else {
        let sha: string;
        if (c.parts.length === 1 && c.parts[0].startsWith("gh:")) {
          sha = c.parts[0].slice(3);
        } else {
          sha = await createBlob(cfg, await joinParts(c.parts));
        }
        shas[c.path] = sha;
        tree.push({ path: c.path, blobSha: sha });
      }
    }
    const commitSha = await commitTree(cfg, tree, message);
    return { commit: commitSha, shas };
  }

  for (const c of changes) {
    const full = safeLocalPath(c.path);
    if ("remove" in c) {
      await fs.rm(full, { force: true });
      continue;
    }
    const buf = "text" in c ? Buffer.from(c.text, "utf-8") : await joinParts(c.parts);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, buf);
    shas[c.path] = gitBlobSha(buf);
  }
  return { shas };
}

export async function storeStatus(): Promise<{
  kind: StoreKind;
  ok: boolean;
  message: string;
  branch?: string;
}> {
  const kind = storeKind();
  if (kind === "none") return { kind, ok: false, message: NOT_CONFIGURED };
  if (kind === "local")
    return {
      kind,
      ok: true,
      message: "Local mode: saves write straight to the files on this computer.",
    };
  return { kind, ...(await checkConnection(githubConfig()!)) };
}
