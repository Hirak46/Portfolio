/**
 * The admin panel's AI assistant. Claude reads the current content (plus any
 * attached CV, paper or screenshot) and proposes small edit operations. The
 * operations are applied to a copy and shown to you; nothing is published
 * until you review it and press Publish.
 *
 * Needs ANTHROPIC_API_KEY in Vercel. ANTHROPIC_MODEL optionally overrides
 * the model (default claude-opus-5-6).
 */
import Anthropic from "@anthropic-ai/sdk";
import type { ContentBundle } from "@/lib/content/types";
import type { EditOperation } from "@/lib/content/patch";

const DEFAULT_MODEL = "claude-opus-5-6";

export function aiModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

export function aiStatus(): { configured: boolean; model: string; message: string } {
  const configured = !!process.env.ANTHROPIC_API_KEY?.trim();
  return {
    configured,
    model: aiModel(),
    message: configured
      ? `Ready (${aiModel()})`
      : "Add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables, then redeploy.",
  };
}

export interface Attachment {
  name: string;
  mediaType: string;
  /** base64 */
  data: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AiProposal {
  summary: string;
  questions: string;
  operations: EditOperation[];
}

const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "questions", "operations"],
  properties: {
    summary: {
      type: "string",
      description: "One or two plain sentences on what you changed, written to the site owner.",
    },
    questions: {
      type: "string",
      description:
        "A question for the owner when something needed is missing or unclear, otherwise an empty string.",
    },
    operations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["file", "op", "path", "value_json", "description"],
        properties: {
          file: { type: "string", enum: ["profile", "publications", "projects"] },
          op: { type: "string", enum: ["set", "insert", "remove"] },
          path: { type: "string" },
          value_json: { type: "string" },
          description: { type: "string" },
        },
      },
    },
  },
} as const;

const SYSTEM_PROMPT = `You edit the content of an academic portfolio website through a structured list of edit operations. The site owner is the researcher the site is about; they give you instructions in plain words and sometimes attach files (their CV, a paper, a screenshot).

The content lives in three JSON files:
- "profile": one object. Fields: name, title, tagline, email, phone, location, photo, cvPath, bio, interests (list of text), education (list of {degree, institution, year, description, thesis?: [{title, venue, status}]}), social {scholar, github, linkedin, orcid, researchgate}, stats {publications, citations, hIndex, i10Index} (numbers shown in the hero), scholarStats {totalCitations, citationsSince2021, hIndex, hIndexSince2021, i10Index, i10IndexSince2021, lastUpdated}, skills {languages, programming, platforms, tools, documentation, soft} (lists of text), workExperience (list of {position, organization, location, period, description, email?}), reviewExperience {journals: list of text, conferences: list of {name, fullName, date, location, publisher, role}}, memberships (list of {organization, period, type}), awards (list of {title, event, date, paperId?}), certifications (list of text), volunteer (list of text), references (list of {name, position, department, institution, location, email, url?, relation?}), manuscriptsUnderReview (list of {kind: "journal" | "conference", title, authors: list of text, venue}).
- "publications": a list of {id (text), title, authors (list of text), venue, year (number), citations (number), pdf (link or ""), doi (bare DOI like "10.1000/xyz" or ""), abstract, type: "journal" | "conference" | "book-chapter", impactFactor?, location?, award?}.
- "projects": a list of {id (text), title, description, technologies (list of text), github (link), demo (link or null), image, featured (true/false), date}.

Each operation has:
- file: which file to change.
- op: "set" replaces or creates the value at path; "insert" adds a new list entry at path (use "-" as the last segment to add at the end); "remove" deletes the value at path.
- path: a JSON pointer inside that file, like "/bio", "/education/1/year", "/skills/programming/-". In publications and projects, pick an entry by id with a segment like "/[id=12]/citations" instead of a position.
- value_json: the new value written as JSON text ("\\"text\\"", "42", "{...}", "[...]"); use "" for remove.
- description: a short plain description of the change for the owner, like "Add HAD-FL to manuscripts under review".

Rules:
- Change only what the instruction asks for. Keep every other field exactly as it is.
- Use only facts from the instruction, the attachments or the existing content. Never invent authors, venues, years, DOIs, numbers or links. If something needed is missing, leave it out and ask in "questions".
- Match the style of existing entries (how dates, venues and author names are written).
- Prefer the smallest operations: set one field rather than rewriting a whole list when only one field changes.
- New publications and projects need an id that no other entry has; use the next number after the highest numeric id.
- When a manuscript under review gets published, remove it from manuscriptsUnderReview and add it to publications.
- Keep "stats.publications" equal to the number of publications when you add or remove publications, unless told otherwise.
- When updating from a CV, compare it with the current content and change only what differs or is new.
- If the request isn't about the site's content, return no operations and say so in "summary".`;

function contentMessage(bundle: ContentBundle): string {
  return `Current content of the three files:\n\n<profile>\n${JSON.stringify(
    bundle.profile,
    null,
    1,
  )}\n</profile>\n\n<publications>\n${JSON.stringify(
    bundle.publications,
    null,
    1,
  )}\n</publications>\n\n<projects>\n${JSON.stringify(bundle.projects, null, 1)}\n</projects>`;
}

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

function attachmentBlocks(attachments: Attachment[]): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  for (const a of attachments) {
    if (a.mediaType === "application/pdf") {
      blocks.push({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: a.data },
      });
    } else if (/^image\/(jpeg|png|webp|gif)$/.test(a.mediaType)) {
      blocks.push({
        type: "image",
        source: { type: "base64", media_type: a.mediaType, data: a.data },
      });
    } else {
      const text = Buffer.from(a.data, "base64").toString("utf-8");
      blocks.push({ type: "text", text: `<attachment name="${a.name}">\n${text}\n</attachment>` });
    }
  }
  return blocks;
}

/** Models with server-side refusal fallbacks. */
const supportsFallbacks = (model: string) =>
  /^claude-(opus|sonnet|fable)-5/.test(model);

export class AiError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

export async function proposeEdits(input: {
  instruction: string;
  bundle: ContentBundle;
  attachments: Attachment[];
  history: ChatTurn[];
}): Promise<AiProposal> {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new AiError(aiStatus().message, 503);
  const client = new Anthropic();
  const model = aiModel();

  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  // Earlier turns of this conversation, so follow-ups like "also add…" work.
  for (const turn of input.history.slice(-6)) {
    if (!turn.text.trim()) continue;
    const role = turn.role === "assistant" ? "assistant" : "user";
    if (messages.length === 0 && role === "assistant") continue;
    if (messages.length && messages[messages.length - 1].role === role) {
      const prev = messages[messages.length - 1];
      prev.content = `${prev.content as string}\n\n${turn.text}`;
    } else {
      messages.push({ role, content: turn.text });
    }
  }
  if (messages.length && messages[messages.length - 1].role === "user") messages.pop();

  messages.push({
    role: "user",
    content: [
      ...(attachmentBlocks(input.attachments) as Anthropic.Beta.BetaContentBlockParam[]),
      { type: "text", text: contentMessage(input.bundle) },
      {
        type: "text",
        text: `Instruction from the site owner:\n${input.instruction.trim() || "Update the site from the attached file(s)."}`,
      },
    ],
  });

  const request = {
    model,
    max_tokens: 32000,
    system: SYSTEM_PROMPT,
    messages,
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: OUTPUT_SCHEMA },
    },
    ...(supportsFallbacks(model)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }
      : {}),
  } as unknown as Parameters<typeof client.beta.messages.stream>[0];

  for (let attempt = 0; attempt < 2; attempt++) {
    let response: Anthropic.Beta.BetaMessage;
    try {
      // Streamed so a long answer can't hit an HTTP timeout.
      response = await client.beta.messages.stream(request).finalMessage();
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError)
        throw new AiError("Anthropic rejected ANTHROPIC_API_KEY. Check the key in Vercel.", 502);
      if (e instanceof Anthropic.PermissionDeniedError)
        throw new AiError(`This API key can't use ${model}: ${e.message}`, 502);
      if (e instanceof Anthropic.RateLimitError)
        throw new AiError("The AI is busy right now (rate limit). Try again in a minute.", 429);
      if (e instanceof Anthropic.BadRequestError)
        throw new AiError(`The AI request was refused: ${e.message}`, 400);
      if (e instanceof Anthropic.APIError)
        throw new AiError(`The AI service had a problem (${e.status ?? "network"}). Try again.`, 502);
      throw e;
    }

    const stop = response.stop_reason as string;
    if (stop === "schema_enforcement_failed" && attempt === 0) continue;
    if (stop === "refusal")
      throw new AiError("The AI declined this request. Try wording it differently.", 422);
    if (stop === "max_tokens")
      throw new AiError("That change was too big for one go. Try splitting it into smaller requests.", 422);
    if (stop !== "end_turn")
      throw new AiError(`The AI stopped early (${stop}). Try again.`, 502);

    const texts = response.content.filter((b) => b.type === "text");
    const last = texts[texts.length - 1] as { text: string } | undefined;
    if (!last) throw new AiError("The AI returned no answer. Try again.", 502);
    try {
      const parsed = JSON.parse(last.text) as AiProposal;
      return {
        summary: String(parsed.summary || ""),
        questions: String(parsed.questions || ""),
        operations: Array.isArray(parsed.operations) ? parsed.operations : [],
      };
    } catch {
      if (attempt === 0) continue;
      throw new AiError("The AI's answer couldn't be read. Try again.", 502);
    }
  }
  throw new AiError("The AI's answer didn't match the expected format. Try again.", 502);
}
