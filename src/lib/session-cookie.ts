import type { NextResponse } from "next/server";

/** HttpOnly opaque session cookie name. */
export const SESSION_COOKIE_NAME = "cc_session";

const SESSION_DAYS = 30;

export function sessionCookieSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

export function sessionExpiryDate(from = Date.now()): Date {
  return new Date(from + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

/** Options used when setting a live session cookie. */
export function sessionCookieSetOptions(expires: Date = sessionExpiryDate()) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: sessionCookieSecure(),
    path: "/",
    expires,
  };
}

/** Options that clear the session cookie (must match path/secure/sameSite). */
export function sessionCookieClearOptions() {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: sessionCookieSecure(),
    path: "/",
    expires: new Date(0),
  };
}

/** Clear `cc_session` on a middleware / route-handler response. */
export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieClearOptions());
}

/**
 * Safe return path after clearing a stale session cookie.
 * Only auth pages — never open redirects to external or /app URLs.
 */
export function safeAuthReturnPath(raw: string | null | undefined): string {
  if (!raw) return "/login";
  const path = raw.trim();
  if (!path.startsWith("/") || path.startsWith("//")) return "/login";
  if (path.includes("://") || path.includes("\\")) return "/login";

  const pathname = path.split("?")[0] ?? path;
  if (pathname === "/login" || pathname === "/forgot-password") {
    return path;
  }
  // Invite / reset tokens are base64url (A-Za-z0-9_-).
  if (/^\/invite\/[A-Za-z0-9_-]+$/.test(pathname)) return path;
  if (/^\/reset-password\/[A-Za-z0-9_-]+$/.test(pathname)) return path;
  return "/login";
}
