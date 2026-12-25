import { adminPassword } from "@/lib/server/auth";
import { aiStatus } from "@/lib/server/ai";
import { ok, fail } from "@/lib/server/content";
import { storeStatus } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** Everything the dashboard needs to show whether saving, uploads and AI work. */
export async function GET() {
  try {
    return ok({
      storage: await storeStatus(),
      ai: aiStatus(),
      auth: { usingDefaultPassword: adminPassword().isDefault },
      environment: process.env.VERCEL_ENV || (process.env.VERCEL ? "vercel" : "local"),
    });
  } catch (e) {
    return fail(e);
  }
}
