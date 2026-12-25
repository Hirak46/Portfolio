/**
 * Admin sign-in. The password is checked on the server and the browser gets
 * a signed, HTTP-only session cookie. Works in both the Node and Edge
 * runtimes (middleware), so it only uses Web Crypto.
 *
 * ADMIN_PASSWORD       sets the admin password (recommended).
 * ADMIN_SESSION_SECRET optional extra secret for signing sessions.
 * Without ADMIN_PASSWORD the old built-in password keeps working, and the
 * admin panel shows a warning until ADMIN_PASSWORD is set.
 */

export const SESSION_COOKIE = "portfolio_admin";
const SESSION_DAYS = 7;
const LEGACY_PASSWORD = "hirak2024admin";

export function adminPassword(): { password: string; isDefault: boolean } {
  const fromEnv = process.env.ADMIN_PASSWORD?.trim();
  return fromEnv
    ? { password: fromEnv, isDefault: false }
    : { password: LEGACY_PASSWORD, isDefault: true };
}

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer): string {
  let s = "";
  new Uint8Array(bytes).forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(data: string): Promise<string> {
  const secret =
    (process.env.ADMIN_SESSION_SECRET || "") + "|" + adminPassword().password;
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Compare two strings without leaking where they differ. */
export function safeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++)
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export async function createSession(): Promise<{ value: string; maxAge: number }> {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const payload = `v1.${Math.floor(Date.now() / 1000) + maxAge}`;
  return { value: `${payload}.${await hmac(payload)}`, maxAge };
}

export async function verifySession(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  return safeEqual(parts[2], await hmac(`${parts[0]}.${parts[1]}`));
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}
