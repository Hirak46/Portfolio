"use client";

/** Calls from the admin panel to its server routes. */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T = Record<string, any>>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api/admin/${path}`, {
      cache: "no-store",
      credentials: "same-origin",
      ...rest,
      headers: {
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(rest.headers || {}),
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  let body: Record<string, any> = {};
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    if (res.status === 413)
      throw new ApiError("That file is too large to send in one go.", 413);
    if (res.status === 504)
      throw new ApiError("The server took too long to answer. Try again.", 504);
    throw new ApiError(`The server answered with an error (${res.status}).`, res.status);
  }
  if (!res.ok || body.success === false) {
    if (res.status === 401 && path !== "login") window.dispatchEvent(new Event("admin:signed-out"));
    throw new ApiError(body.error || `Request failed (${res.status})`, res.status, body);
  }
  return body as T;
}
