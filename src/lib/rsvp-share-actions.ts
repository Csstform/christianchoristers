"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getProgram } from "@/lib/programs";
import { canManagePrograms } from "@/lib/roles";
import { clientKeyFromAction, takeRateLimit } from "@/lib/rate-limit";
import {
  createRsvpShareLink,
  getActiveShareForProgram,
  revokeRsvpShareLink,
  rsvpShareAuthClearOptions,
  rsvpShareAuthCookieOptions,
  rsvpShareAuthCookieValue,
  RSVP_SHARE_AUTH_COOKIE,
  verifySharePassword,
} from "@/lib/rsvp-share";

export type RsvpShareActionResult =
  | {
      ok: true;
      message?: string;
      shareUrl?: string;
      shareId?: string;
    }
  | { ok: false; error: string };

async function requireManager() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!canManagePrograms(user.role)) {
    throw new Error("Managers and above can manage RSVP share links.");
  }
  return user;
}

export async function createRsvpShareLinkAction(
  programId: string,
  _prev: RsvpShareActionResult | null,
  formData: FormData,
): Promise<RsvpShareActionResult> {
  try {
    const user = await requireManager();
    const program = await getProgram(programId);
    if (!program) throw new Error("Program not found.");

    const password = String(formData.get("password") ?? "").trim();
    const created = await createRsvpShareLink({
      programId,
      createdById: user.id,
      password: password || null,
    });

    revalidatePath(`/app/calendar/${programId}`);
    return {
      ok: true,
      message: password
        ? "Share link created with password. Copy it now — it won’t be shown again."
        : "Share link created. Copy it now — it won’t be shown again.",
      shareUrl: created.shareUrl,
      shareId: created.id,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not create share link.",
    };
  }
}

export async function revokeRsvpShareLinkAction(
  programId: string,
  _prev: RsvpShareActionResult | null,
  formData: FormData,
): Promise<RsvpShareActionResult> {
  try {
    await requireManager();
    const shareId = String(formData.get("shareId") ?? "").trim();
    if (!shareId) throw new Error("Share link id is required.");

    const active = await getActiveShareForProgram(programId);
    if (!active || active.id !== shareId) {
      throw new Error("No active share link to revoke.");
    }

    const revoked = await revokeRsvpShareLink({ programId, shareId });
    if (!revoked) throw new Error("Could not revoke share link.");

    revalidatePath(`/app/calendar/${programId}`);
    return { ok: true, message: "Share link revoked. Outside access is closed." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not revoke share link.",
    };
  }
}

export async function unlockRsvpShareAction(
  rawToken: string,
  _prev: RsvpShareActionResult | null,
  formData: FormData,
): Promise<RsvpShareActionResult> {
  try {
    const clientKey = await clientKeyFromAction();
    const limited = takeRateLimit({
      key: `rsvp-share-unlock:${clientKey}`,
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return {
        ok: false,
        error: `Too many attempts. Try again in ${limited.retryAfterSec}s.`,
      };
    }

    const password = String(formData.get("password") ?? "");
    const result = await verifySharePassword({ rawToken, password });
    if (result === "missing") {
      // Same generic message as a bad password — avoid token oracle.
      return { ok: false, error: "Incorrect password." };
    }
    if (result === "invalid") {
      return { ok: false, error: "Incorrect password." };
    }

    const jar = await cookies();
    jar.set(
      RSVP_SHARE_AUTH_COOKIE,
      rsvpShareAuthCookieValue(rawToken),
      rsvpShareAuthCookieOptions(),
    );
    return { ok: true, message: "Unlocked." };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not unlock.",
    };
  }
}

/** Clear unlock cookie (unused in UI for now; available for tests/helpers). */
export async function clearRsvpShareUnlockAction(): Promise<void> {
  const jar = await cookies();
  jar.set(RSVP_SHARE_AUTH_COOKIE, "", rsvpShareAuthClearOptions());
}
