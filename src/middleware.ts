import { NextResponse, type NextRequest } from "next/server";
import { decideAuthGate } from "@/lib/auth-gate";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value,
  );

  const decision = decideAuthGate({
    pathname,
    hasSessionCookie,
  });

  if (decision.type === "redirect") {
    return NextResponse.redirect(new URL(decision.location, request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Auth pages validate sessions in Node (requireAnonymousPage). Middleware
  // only fast-paths missing cookies away from the member app.
  matcher: ["/app/:path*"],
};
