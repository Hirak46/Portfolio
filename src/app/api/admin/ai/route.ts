import { NextRequest } from "next/server";
import { applyOperations } from "@/lib/content/patch";
import type { ContentBundle } from "@/lib/content/types";
import { normalizeBundle, validateBundle } from "@/lib/content/validate";
import { AiError, proposeEdits, type Attachment, type ChatTurn } from "@/lib/server/ai";
import { fail, ok } from "@/lib/server/content";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Ask the AI assistant for edits. It works on the content you're editing
 * (including unsaved changes) and returns the proposed result. Nothing is
 * saved here: the admin panel shows the changes and you publish them.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const instruction = String(body.instruction || "").slice(0, 8000);
    const bundle = body.content as ContentBundle;
    const attachments = (Array.isArray(body.attachments) ? body.attachments : [])
      .slice(0, 5)
      .map(
        (a: Attachment): Attachment => ({
          name: String(a.name || "file").slice(0, 120),
          mediaType: String(a.mediaType || ""),
          data: String(a.data || ""),
        }),
      );
    const history = (Array.isArray(body.history) ? body.history : []).map(
      (t: ChatTurn): ChatTurn => ({
        role: t.role === "assistant" ? "assistant" : "user",
        text: String(t.text || "").slice(0, 4000),
      }),
    );

    if (!bundle?.profile || !bundle.publications || !bundle.projects)
      return fail(new Error("The current content is missing from the request"), 400);
    if (!instruction.trim() && attachments.length === 0)
      return fail(new Error("Type what you'd like to change, or attach a file"), 400);

    const proposal = await proposeEdits({ instruction, bundle, attachments, history });
    const { result, applied, failed } = applyOperations(bundle, proposal.operations);
    const normalized = normalizeBundle(result);
    const issues = validateBundle(normalized);

    return ok({
      summary: proposal.summary,
      questions: proposal.questions,
      operations: applied,
      failed: failed.map((f) => ({ description: f.op.description, error: f.error })),
      issues,
      result: normalized,
    });
  } catch (e) {
    if (e instanceof AiError) return fail(e, e.status);
    return fail(e);
  }
}
