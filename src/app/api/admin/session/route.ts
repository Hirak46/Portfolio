import { cookies } from "next/headers";
import { adminPassword, SESSION_COOKIE, verifySession } from "@/lib/server/auth";
import { ok } from "@/lib/server/content";

export const dynamic = "force-dynamic";

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return ok({
    authenticated: await verifySession(token),
    usingDefaultPassword: adminPassword().isDefault,
  });
}
