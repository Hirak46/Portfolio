/**
 * Small edit operations on the content files, used by the AI assistant.
 * Paths look like JSON pointers ("/education/0/year"), and a segment may
 * pick a list entry by id instead of position: "/[id=12]/citations".
 * "-" as the last segment of an insert means "add to the end".
 */
import type { ContentBundle, ContentKey } from "./types";

export type EditOp = "set" | "insert" | "remove";

export interface EditOperation {
  file: ContentKey;
  op: EditOp;
  path: string;
  /** JSON text of the new value ("" for remove). */
  value_json: string;
  description: string;
}

function parseSegments(path: string): string[] {
  if (path === "" || path === "/") return [];
  if (!path.startsWith("/")) throw new Error(`Path must start with "/": ${path}`);
  return path
    .slice(1)
    .split("/")
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
}

function resolveIndex(arr: unknown[], seg: string, forInsert = false): number {
  const byId = /^\[id=(.+)\]$/.exec(seg);
  if (byId) {
    const i = arr.findIndex(
      (x) => x && typeof x === "object" && String((x as { id?: unknown }).id) === byId[1],
    );
    if (i < 0) throw new Error(`No entry with id ${byId[1]}`);
    return i;
  }
  if (seg === "-" && forInsert) return arr.length;
  if (!/^\d+$/.test(seg)) throw new Error(`"${seg}" isn't a list position`);
  const i = Number(seg);
  if (i > arr.length || (!forInsert && i >= arr.length))
    throw new Error(`Position ${i} is past the end of the list`);
  return i;
}

/** Apply one operation to a document in place. */
export function applyOperation(doc: unknown, op: EditOperation): unknown {
  const segs = parseSegments(op.path);
  const value =
    op.op === "remove" ? undefined : op.value_json === "" ? "" : JSON.parse(op.value_json);
  if (segs.length === 0) {
    if (op.op === "remove") throw new Error("Can't remove a whole file");
    return value;
  }
  let parent: unknown = doc;
  for (const seg of segs.slice(0, -1)) {
    if (Array.isArray(parent)) parent = parent[resolveIndex(parent, seg)];
    else if (parent && typeof parent === "object") {
      if (!(seg in (parent as object))) throw new Error(`"${seg}" doesn't exist in ${op.path}`);
      parent = (parent as Record<string, unknown>)[seg];
    } else throw new Error(`Can't follow ${op.path}`);
  }
  const last = segs[segs.length - 1];
  if (Array.isArray(parent)) {
    if (op.op === "insert") parent.splice(resolveIndex(parent, last, true), 0, value);
    else if (op.op === "remove") parent.splice(resolveIndex(parent, last), 1);
    else parent[resolveIndex(parent, last)] = value;
  } else if (parent && typeof parent === "object") {
    const obj = parent as Record<string, unknown>;
    if (op.op === "remove") delete obj[last];
    else obj[last] = value;
  } else {
    throw new Error(`Can't change ${op.path}`);
  }
  return doc;
}

/**
 * Apply operations to a copy of the content. Operations that can't be
 * applied are skipped and reported, so one bad step doesn't lose the rest.
 */
export function applyOperations(
  bundle: ContentBundle,
  ops: EditOperation[],
): { result: ContentBundle; applied: EditOperation[]; failed: { op: EditOperation; error: string }[] } {
  const result = JSON.parse(JSON.stringify(bundle)) as ContentBundle;
  const applied: EditOperation[] = [];
  const failed: { op: EditOperation; error: string }[] = [];
  for (const op of ops) {
    if (!["profile", "publications", "projects"].includes(op.file)) {
      failed.push({ op, error: `Unknown file ${op.file}` });
      continue;
    }
    try {
      const trial = JSON.parse(JSON.stringify(result[op.file]));
      (result as Record<ContentKey, unknown>)[op.file] = applyOperation(trial, op);
      applied.push(op);
    } catch (e) {
      failed.push({ op, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { result, applied, failed };
}
