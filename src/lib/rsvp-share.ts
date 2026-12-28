import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { programs, rsvpShareLinks, rsvps, users } from "@/db/schema";
import {
  generateToken,
  hashPassword,
  hashToken,
  hmacSign,
  hmacVerify,
  verifyPassword,
} from "@/lib/crypto";
import { appBaseUrl } from "@/lib/mail";
import { formatProgramWhen } from "@/lib/programs";
import { sessionCookieSecure } from "@/lib/session-cookie";

export const RSVP_SHARE_AUTH_COOKIE = "cc_rsvp_share";

/** Public projection of an RSVP row — no emails or user ids. */
export type PublicRsvpRow = {
  id: string;
  userName: string;
  coming: "yes" | "no";
  practiceSaturday: "yes" | "no";
  programSaturday: "yes" | "no";
  programSunday: "yes" | "no";
  needHousing: "yes" | "no";
  housingDays: string | null;
  housingPeople: number | null;
  notes: string | null;
  updatedAt: string;
};

export type PublicShareProgram = {
  title: string;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  /** Preformatted America/Detroit range for display (avoids client importing DB code). */
  whenLabel: string;
  details: string | null;
};

export type PublicSharePayload = {
  program: PublicShareProgram;
  rows: PublicRsvpRow[];
  passwordRequired: boolean;
  updatedAt: string | null;
};

export type ActiveShareSummary = {
  id: string;
  createdAt: Date;
  hasPassword: boolean;
  createdByName: string | null;
};

function shareAuthMessage(rawToken: string): string {
  return `rsvp-share-auth:v1:${rawToken}`;
}

/**
 * Cookie value proving a successful password unlock for this share token.
 * HMAC with AUTH_SECRET — not computable from the URL token alone.
 */
export function rsvpShareAuthCookieValue(rawToken: string): string {
  return hmacSign(shareAuthMessage(rawToken));
}

export function rsvpShareAuthCookieOptions(maxAgeSec = 60 * 60 * 24 * 14) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: sessionCookieSecure(),
    // Path `/` so the unlock cookie reaches both `/rsvp/...` and `/api/rsvp-share/...`.
    path: "/",
    maxAge: maxAgeSec,
  };
}

export function rsvpShareAuthClearOptions() {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: sessionCookieSecure(),
    path: "/",
    maxAge: 0,
  };
}

export function shareUrlForToken(rawToken: string): string {
  return `${appBaseUrl()}/rsvp/${rawToken}`;
}

export async function getActiveShareForProgram(
  programId: string,
): Promise<ActiveShareSummary | null> {
  const [row] = await db
    .select({
      id: rsvpShareLinks.id,
      createdAt: rsvpShareLinks.createdAt,
      passwordHash: rsvpShareLinks.passwordHash,
      createdByName: users.name,
    })
    .from(rsvpShareLinks)
    .leftJoin(users, eq(rsvpShareLinks.createdById, users.id))
    .where(
      and(
        eq(rsvpShareLinks.programId, programId),
        isNull(rsvpShareLinks.revokedAt),
      ),
    )
    .orderBy(desc(rsvpShareLinks.createdAt))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    createdAt: row.createdAt,
    hasPassword: Boolean(row.passwordHash),
    createdByName: row.createdByName ?? null,
  };
}

/** Revoke every active share link for a program. */
export async function revokeActiveSharesForProgram(
  programId: string,
): Promise<number> {
  const revoked = await db
    .update(rsvpShareLinks)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(rsvpShareLinks.programId, programId),
        isNull(rsvpShareLinks.revokedAt),
      ),
    )
    .returning({ id: rsvpShareLinks.id });
  return revoked.length;
}

/**
 * Create a new share link for a program, revoking any previous active ones
 * (rotate). Returns the raw token once — it is never stored in plaintext.
 */
export async function createRsvpShareLink(input: {
  programId: string;
  createdById: string;
  password?: string | null;
}): Promise<{ rawToken: string; shareUrl: string; id: string }> {
  const program = await db.query.programs.findFirst({
    where: eq(programs.id, input.programId),
  });
  if (!program) throw new Error("Program not found.");

  const password = input.password?.trim() || null;
  if (password !== null && password.length < 4) {
    throw new Error("Share password must be at least 4 characters.");
  }

  await revokeActiveSharesForProgram(input.programId);

  const rawToken = generateToken(32);
  const passwordHash = password ? await hashPassword(password) : null;

  const [row] = await db
    .insert(rsvpShareLinks)
    .values({
      programId: input.programId,
      tokenHash: hashToken(rawToken),
      passwordHash,
      createdById: input.createdById,
    })
    .returning({ id: rsvpShareLinks.id });

  return {
    id: row.id,
    rawToken,
    shareUrl: shareUrlForToken(rawToken),
  };
}

export async function revokeRsvpShareLink(input: {
  programId: string;
  shareId: string;
}): Promise<boolean> {
  const [row] = await db
    .update(rsvpShareLinks)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(rsvpShareLinks.id, input.shareId),
        eq(rsvpShareLinks.programId, input.programId),
        isNull(rsvpShareLinks.revokedAt),
      ),
    )
    .returning({ id: rsvpShareLinks.id });
  return Boolean(row);
}

type ShareLookup =
  | { kind: "missing" }
  | {
      kind: "found";
      link: typeof rsvpShareLinks.$inferSelect;
      program: typeof programs.$inferSelect;
    };

async function lookupShareByRawToken(rawToken: string): Promise<ShareLookup> {
  const trimmed = rawToken.trim();
  // Reject obviously malformed tokens early (base64url, ~43 chars for 32 bytes).
  if (!trimmed || trimmed.length < 20 || trimmed.length > 128) {
    return { kind: "missing" };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return { kind: "missing" };
  }

  const tokenHash = hashToken(trimmed);
  const [row] = await db
    .select({
      link: rsvpShareLinks,
      program: programs,
    })
    .from(rsvpShareLinks)
    .innerJoin(programs, eq(rsvpShareLinks.programId, programs.id))
    .where(
      and(eq(rsvpShareLinks.tokenHash, tokenHash), isNull(rsvpShareLinks.revokedAt)),
    )
    .limit(1);

  if (!row) return { kind: "missing" };
  return { kind: "found", link: row.link, program: row.program };
}

export async function listPublicRsvpsForProgram(
  programId: string,
): Promise<PublicRsvpRow[]> {
  const rows = await db
    .select({
      id: rsvps.id,
      userName: users.name,
      coming: rsvps.coming,
      practiceSaturday: rsvps.practiceSaturday,
      programSaturday: rsvps.programSaturday,
      programSunday: rsvps.programSunday,
      needHousing: rsvps.needHousing,
      housingDays: rsvps.housingDays,
      housingPeople: rsvps.housingPeople,
      notes: rsvps.notes,
      updatedAt: rsvps.updatedAt,
    })
    .from(rsvps)
    .innerJoin(users, eq(rsvps.userId, users.id))
    .where(eq(rsvps.programId, programId))
    .orderBy(asc(users.name));

  return rows.map((row) => ({
    id: row.id,
    userName: row.userName,
    coming: row.coming,
    practiceSaturday: row.practiceSaturday,
    programSaturday: row.programSaturday,
    programSunday: row.programSunday,
    needHousing: row.needHousing,
    housingDays: row.housingDays,
    housingPeople: row.housingPeople,
    notes: row.notes,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

function toPublicProgram(
  program: typeof programs.$inferSelect,
): PublicShareProgram {
  return {
    title: program.title,
    location: program.location,
    startsAt: program.startsAt.toISOString(),
    endsAt: program.endsAt ? program.endsAt.toISOString() : null,
    whenLabel: formatProgramWhen(program.startsAt, program.endsAt),
    details: program.details,
  };
}

export function isSharePasswordUnlocked(
  rawToken: string,
  cookieValue: string | undefined,
): boolean {
  if (!cookieValue) return false;
  return hmacVerify(shareAuthMessage(rawToken), cookieValue);
}

/**
 * Resolve a share token for public viewing.
 * Returns null for invalid/revoked tokens (callers should 404 identically).
 * When password-protected and not unlocked, returns locked payload with no rows.
 */
export async function resolvePublicShare(input: {
  rawToken: string;
  authCookie?: string | undefined;
}): Promise<
  | { status: "missing" }
  | { status: "locked"; program: PublicShareProgram }
  | { status: "ok"; payload: PublicSharePayload }
> {
  const lookup = await lookupShareByRawToken(input.rawToken);
  if (lookup.kind === "missing") return { status: "missing" };

  const { link, program } = lookup;
  const publicProgram = toPublicProgram(program);
  const passwordRequired = Boolean(link.passwordHash);

  if (
    passwordRequired &&
    !isSharePasswordUnlocked(input.rawToken, input.authCookie)
  ) {
    return { status: "locked", program: publicProgram };
  }

  const rows = await listPublicRsvpsForProgram(program.id);
  const updatedAt =
    rows.reduce<string | null>((latest, row) => {
      if (!latest || row.updatedAt > latest) return row.updatedAt;
      return latest;
    }, null) ?? program.updatedAt.toISOString();

  return {
    status: "ok",
    payload: {
      program: publicProgram,
      rows,
      passwordRequired,
      updatedAt,
    },
  };
}

export async function verifySharePassword(input: {
  rawToken: string;
  password: string;
}): Promise<"ok" | "missing" | "invalid"> {
  const lookup = await lookupShareByRawToken(input.rawToken);
  if (lookup.kind === "missing") return "missing";

  const { link } = lookup;
  if (!link.passwordHash) {
    // No password configured — treat as already open.
    return "ok";
  }

  const ok = await verifyPassword(input.password, link.passwordHash);
  return ok ? "ok" : "invalid";
}

/** Pure helpers for tests / projection guards. */
export function projectMemberRsvpForPublic(input: {
  id: string;
  userName: string;
  userEmail?: string;
  userId?: string;
  coming: "yes" | "no";
  practiceSaturday: "yes" | "no";
  programSaturday: "yes" | "no";
  programSunday: "yes" | "no";
  needHousing: "yes" | "no";
  housingDays: string | null;
  housingPeople: number | null;
  notes: string | null;
  updatedAt: Date | string;
}): PublicRsvpRow {
  return {
    id: input.id,
    userName: input.userName,
    coming: input.coming,
    practiceSaturday: input.practiceSaturday,
    programSaturday: input.programSaturday,
    programSunday: input.programSunday,
    needHousing: input.needHousing,
    housingDays: input.housingDays,
    housingPeople: input.housingPeople,
    notes: input.notes,
    updatedAt:
      typeof input.updatedAt === "string"
        ? input.updatedAt
        : input.updatedAt.toISOString(),
  };
}
