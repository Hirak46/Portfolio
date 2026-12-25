import { NextRequest, NextResponse } from "next/server";
import {
  adminPassword,
  createSession,
  safeEqual,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/server/auth";
import { NO_STORE } from "@/lib/server/content";

export const dynamic = "force-dynamic";

// Best-effort slow-down for repeated wrong passwords (per server instance).
const failures = new Map<string, { count: number; until: number }>();

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const record = failures.get(ip);
  if (record && record.until > Date.now()) {
    return NextResponse.json(
      { success: false, error: "Too many attempts. Wait a minute and try again." },
      { status: 429, headers: NO_STORE },
    );
  }

  let password = "";
  try {
    password = String((await request.json()).password ?? "");
  } catch {
    /* empty body */
  }

  if (!password || !safeEqual(password, adminPassword().password)) {
    const count = (record?.count ?? 0) + 1;
    failures.set(ip, { count, until: count >= 5 ? Date.now() + 60_000 : 0 });
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json(
      { success: false, error: "That password isn't right." },
      { status: 401, headers: NO_STORE },
    );
  }

  failures.delete(ip);
  const session = await createSession();
  const res = NextResponse.json(
    { success: true, usingDefaultPassword: adminPassword().isDefault },
    { headers: NO_STORE },
  );
  res.cookies.set(SESSION_COOKIE, session.value, sessionCookieOptions(session.maxAge));
  return res;
}
