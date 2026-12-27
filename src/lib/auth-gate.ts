import { safeAppPath } from "@/lib/paths";

export type AuthGateDecision =
  | { type: "next" }
  | { type: "redirect"; location: string };

/**
 * Edge-safe auth gate for middleware.
 *
 * Cookie *presence* alone must never mean "logged in". Invalid/stale/forged
 * `cc_session` values would otherwise bounce `/login` ↔ `/app` forever when
 * the member layout validates the session against the DB.
 *
 * Middleware only fast-paths unauthenticated visitors away from `/app`.
 * Real session checks (and clearing bad cookies) happen in Node via
 * `getCurrentUser` + `/auth/clear-session`.
 */
export function decideAuthGate(input: {
  pathname: string;
  hasSessionCookie: boolean;
}): AuthGateDecision {
  const { pathname, hasSessionCookie } = input;

  if (pathname.startsWith("/app") && !hasSessionCookie) {
    const next = safeAppPath(pathname);
    const location =
      next === "/app" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
    return { type: "redirect", location };
  }

  // Intentionally ignore cookie presence on /login, /invite, /forgot-password,
  // and /reset-password — those pages validate via getCurrentUser().
  return { type: "next" };
}
