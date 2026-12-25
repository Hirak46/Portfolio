/**
 * Minimal GitHub REST client used by the admin API on Vercel, where the
 * filesystem is read-only. Every save becomes a commit, and Vercel redeploys.
 *
 * Env vars: GITHUB_TOKEN (required), GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH.
 * On Vercel preview deployments, saves go to the preview's own branch so
 * testing an admin change never touches the live site.
 */
const API = "https://api.github.com";

export interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
}

export function githubConfig(): GitHubConfig | null {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) return null;
  return {
    token,
    owner: process.env.GITHUB_OWNER?.trim() || "Hirak46",
    repo: process.env.GITHUB_REPO?.trim() || "Portfolio",
  };
}

export class GitHubError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function headers(token: string): Record<string, string> {
  return {
    Authorization: `${token.startsWith("ghp_") ? "token" : "Bearer"} ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

const encodePath = (p: string) =>
  p
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/");

async function gh<T = any>(
  cfg: GitHubConfig,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}${path}`, {
    ...init,
    headers: { ...headers(cfg.token), ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body?.message ? `: ${body.message}` : "";
    } catch {
      /* ignore */
    }
    if (res.status === 401)
      throw new GitHubError(
        "GitHub rejected the token (401). The GITHUB_TOKEN in Vercel is invalid or expired.",
        401,
      );
    if (res.status === 403 || res.status === 404)
      throw new GitHubError(
        `GitHub said ${res.status}${detail} for ${path.split("?")[0]}. Check that GITHUB_TOKEN can read and write the contents of ${cfg.owner}/${cfg.repo}.`,
        res.status,
      );
    throw new GitHubError(`GitHub request failed (${res.status})${detail}`, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

let cachedDefaultBranch: string | null = null;

export async function targetBranch(cfg: GitHubConfig): Promise<string> {
  if (process.env.GITHUB_BRANCH?.trim()) return process.env.GITHUB_BRANCH.trim();
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF)
    return process.env.VERCEL_GIT_COMMIT_REF;
  if (!cachedDefaultBranch) {
    const repo = await gh(cfg, "");
    cachedDefaultBranch = repo.default_branch || "main";
  }
  return cachedDefaultBranch!;
}

/** Read a file. Returns null when it doesn't exist. */
export async function getFile(
  cfg: GitHubConfig,
  path: string,
): Promise<{ content: Buffer; sha: string } | null> {
  const branch = await targetBranch(cfg);
  try {
    const data = await gh(
      cfg,
      `/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}`,
    );
    if (Array.isArray(data) || data.type !== "file") return null;
    let content: Buffer;
    if (data.content && data.encoding === "base64") {
      content = Buffer.from(data.content, "base64");
    } else {
      // Files over 1 MB come without inline content.
      content = await getBlob(cfg, data.sha);
    }
    return { content, sha: data.sha };
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    throw e;
  }
}

export async function listDir(
  cfg: GitHubConfig,
  dir: string,
): Promise<Array<{ name: string; path: string; size: number }>> {
  const branch = await targetBranch(cfg);
  try {
    const data = await gh(
      cfg,
      `/contents/${encodePath(dir)}?ref=${encodeURIComponent(branch)}`,
    );
    if (!Array.isArray(data)) return [];
    return data
      .filter((d: any) => d.type === "file")
      .map((d: any) => ({ name: d.name, path: d.path, size: d.size }));
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return [];
    throw e;
  }
}

export async function createBlob(cfg: GitHubConfig, data: Buffer): Promise<string> {
  const blob = await gh(cfg, "/git/blobs", {
    method: "POST",
    body: JSON.stringify({ content: data.toString("base64"), encoding: "base64" }),
  });
  return blob.sha;
}

export async function getBlob(cfg: GitHubConfig, sha: string): Promise<Buffer> {
  const blob = await gh(cfg, `/git/blobs/${sha}`);
  return Buffer.from(blob.content, "base64");
}

export type TreeChange =
  | { path: string; blobSha: string }
  | { path: string; remove: true };

/**
 * Make one commit with all the given changes on the target branch.
 * Retries once if someone else pushed in between.
 */
export async function commitTree(
  cfg: GitHubConfig,
  changes: TreeChange[],
  message: string,
): Promise<string> {
  const branch = await targetBranch(cfg);
  for (let attempt = 0; attempt < 2; attempt++) {
    const ref = await gh(cfg, `/git/ref/heads/${encodeURIComponent(branch)}`);
    const headSha: string = ref.object.sha;
    const head = await gh(cfg, `/git/commits/${headSha}`);
    const tree = await gh(cfg, "/git/trees", {
      method: "POST",
      body: JSON.stringify({
        base_tree: head.tree.sha,
        tree: changes.map((c) =>
          "remove" in c
            ? { path: c.path, mode: "100644", type: "blob", sha: null }
            : { path: c.path, mode: "100644", type: "blob", sha: c.blobSha },
        ),
      }),
    });
    const commit = await gh(cfg, "/git/commits", {
      method: "POST",
      body: JSON.stringify({ message, tree: tree.sha, parents: [headSha] }),
    });
    try {
      await gh(cfg, `/git/refs/heads/${encodeURIComponent(branch)}`, {
        method: "PATCH",
        body: JSON.stringify({ sha: commit.sha, force: false }),
      });
      return commit.sha;
    } catch (e) {
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
  throw new GitHubError("Could not update the branch after a retry", 409);
}

/** Check the token and its permissions, for the admin status panel. */
export async function checkConnection(cfg: GitHubConfig): Promise<{
  ok: boolean;
  message: string;
  branch?: string;
}> {
  try {
    const repo = await gh(cfg, "");
    const branch = await targetBranch(cfg);
    const canPush = repo.permissions ? !!(repo.permissions.push || repo.permissions.admin) : true;
    if (!canPush)
      return {
        ok: false,
        branch,
        message: `The token can read ${repo.full_name} but can't write to it. Give it "Contents: Read and write".`,
      };
    return { ok: true, branch, message: `Connected to ${repo.full_name} (${branch})` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * How the Vercel deployment for a commit is going, read from the
 * GitHub deployments Vercel creates. "unknown" when it can't be read.
 */
export async function deploymentState(
  cfg: GitHubConfig,
  sha: string,
): Promise<{ state: "pending" | "success" | "failure" | "unknown"; url?: string }> {
  try {
    const deployments = await gh(cfg, `/deployments?sha=${sha}&per_page=10`);
    if (!Array.isArray(deployments) || deployments.length === 0)
      return { state: "pending" };
    const wanted = process.env.VERCEL_ENV === "preview" ? /preview/i : /production/i;
    const preferred =
      deployments.find((d: any) => wanted.test(String(d.environment))) ||
      deployments[0];
    const statuses = await gh(cfg, `/deployments/${preferred.id}/statuses?per_page=5`);
    const latest = Array.isArray(statuses) ? statuses[0] : null;
    if (!latest) return { state: "pending" };
    const url = latest.environment_url || latest.target_url || undefined;
    if (latest.state === "success") return { state: "success", url };
    if (latest.state === "failure" || latest.state === "error")
      return { state: "failure", url };
    return { state: "pending", url };
  } catch {
    return { state: "unknown" };
  }
}
