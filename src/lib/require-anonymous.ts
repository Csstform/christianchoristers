import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  SESSION_COOKIE_NAME,
  safeAuthReturnPath,
} from "@/lib/session-cookie";

/**
 * For public auth pages: send active sessions away, and bounce stale cookies
 * through `/auth/clear-session` so they cannot poison later gates.
 */
export async function requireAnonymousPage(
  returnPath: string,
  options?: { redirectAuthenticatedTo?: string },
): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    redirect(options?.redirectAuthenticatedTo ?? "/app");
  }

  const jar = await cookies();
  if (jar.get(SESSION_COOKIE_NAME)?.value) {
    const next = safeAuthReturnPath(returnPath);
    redirect(`/auth/clear-session?next=${encodeURIComponent(next)}`);
  }
}
