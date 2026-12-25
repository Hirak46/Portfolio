import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/server/auth";

/** Routes that work without a session (signing in and checking the session). */
const PUBLIC_ADMIN_ROUTES = new Set([
  "/api/admin/login",
  "/api/admin/logout",
  "/api/admin/session",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Reject cross-site writes: only the admin page itself may call these routes.
  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.nextUrl.host) {
      return NextResponse.json(
        { success: false, error: "Cross-site request blocked" },
        { status: 403 },
      );
    }
  }

  if (PUBLIC_ADMIN_ROUTES.has(pathname)) return NextResponse.next();

  const ok = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!ok) {
    return NextResponse.json(
      { success: false, error: "Your admin session has ended. Sign in again." },
      { status: 401 },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/admin/:path*"],
};
