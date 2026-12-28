import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  resolvePublicShare,
  RSVP_SHARE_AUTH_COOKIE,
} from "@/lib/rsvp-share";
import { clientKeyFromHeaders, takeRateLimit } from "@/lib/rate-limit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const limited = takeRateLimit({
    key: `rsvp-share-poll:${clientKeyFromHeaders(request.headers)}`,
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  const { token } = await context.params;
  const jar = await cookies();
  const authCookie = jar.get(RSVP_SHARE_AUTH_COOKIE)?.value;

  const resolved = await resolvePublicShare({
    rawToken: token,
    authCookie,
  });

  if (resolved.status === "missing") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (resolved.status === "locked") {
    return NextResponse.json(
      { error: "Password required", passwordRequired: true },
      { status: 401 },
    );
  }

  return NextResponse.json(resolved.payload, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
