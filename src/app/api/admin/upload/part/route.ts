import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/server/content";
import { MAX_PART_BYTES } from "@/lib/server/files";
import { stagePart } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** Receive one piece (up to 3 MB) of a file being uploaded. */
export async function POST(request: NextRequest) {
  try {
    const data = Buffer.from(await request.arrayBuffer());
    if (!data.length) return fail(new Error("Empty upload piece"), 400);
    if (data.length > MAX_PART_BYTES)
      return fail(new Error("Upload piece too large"), 413);
    return ok({ part: await stagePart(data) });
  } catch (e) {
    return fail(e);
  }
}
