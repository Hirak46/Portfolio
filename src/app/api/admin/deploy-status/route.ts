import { NextRequest } from "next/server";
import { deploymentState, githubConfig } from "@/lib/server/github";
import { ok, fail } from "@/lib/server/content";

export const dynamic = "force-dynamic";

/** Whether Vercel has finished publishing a saved commit. */
export async function GET(request: NextRequest) {
  try {
    const sha = request.nextUrl.searchParams.get("sha") || "";
    const cfg = githubConfig();
    if (!cfg || !/^[0-9a-f]{40}$/.test(sha)) return ok({ state: "unknown" });
    return ok(await deploymentState(cfg, sha));
  } catch (e) {
    return fail(e);
  }
}
