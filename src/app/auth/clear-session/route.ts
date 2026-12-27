import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { hashToken } from "@/lib/crypto";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  safeAuthReturnPath,
} from "@/lib/session-cookie";

/**
 * Clears a stale/forged `cc_session` cookie and returns the browser to an
 * auth page. Used when DB session validation fails but the cookie remains
 * (admin disable, expiry, garbage values) so `/login` ↔ `/app` cannot loop.
 */
export async function GET(request: NextRequest) {
  const raw = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (raw) {
    // Best-effort: drop the DB row if this token still exists (e.g. expired
    // but not yet pruned). Disabled users already had rows deleted.
    try {
      await db
        .delete(sessions)
        .where(eq(sessions.tokenHash, hashToken(raw)));
    } catch (error) {
      console.error("[auth] clear-session DB delete failed", error);
    }
  }

  const next = safeAuthReturnPath(
    request.nextUrl.searchParams.get("next"),
  );
  const response = NextResponse.redirect(new URL(next, request.url));
  clearSessionCookie(response);
  return response;
}
