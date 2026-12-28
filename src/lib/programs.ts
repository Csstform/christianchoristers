import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { programs, rsvps, users } from "@/db/schema";

export type YesNo = "yes" | "no";

export async function listPrograms() {
  return db.select().from(programs).orderBy(asc(programs.startsAt));
}

export async function listUpcomingPrograms() {
  return db
    .select()
    .from(programs)
    .where(gte(programs.startsAt, new Date()))
    .orderBy(asc(programs.startsAt));
}

/** Upcoming programs opted into the public home schedule. */
export async function listPublicUpcomingPrograms() {
  return db
    .select()
    .from(programs)
    .where(
      and(gte(programs.startsAt, new Date()), eq(programs.isPublic, true)),
    )
    .orderBy(asc(programs.startsAt));
}

export async function listPastPrograms() {
  return db
    .select()
    .from(programs)
    .where(lt(programs.startsAt, new Date()))
    .orderBy(desc(programs.startsAt));
}

export async function getProgram(id: string) {
  const [row] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
  return row ?? null;
}

export async function createProgram(input: {
  title: string;
  location?: string;
  startsAt: Date;
  endsAt?: Date | null;
  details?: string;
  isPublic?: boolean;
  createdById: string;
}) {
  const title = input.title.trim();
  if (!title) throw new Error("Title is required.");
  if (Number.isNaN(input.startsAt.getTime())) {
    throw new Error("Start date/time is required.");
  }

  const [row] = await db
    .insert(programs)
    .values({
      title,
      location: input.location?.trim() || null,
      startsAt: input.startsAt,
      endsAt: input.endsAt ?? null,
      details: input.details?.trim() || null,
      isPublic: input.isPublic !== false,
      createdById: input.createdById,
    })
    .returning();
  return row;
}

export async function updateProgram(
  id: string,
  input: {
    title: string;
    location?: string;
    startsAt: Date;
    endsAt?: Date | null;
    details?: string;
    isPublic?: boolean;
  },
) {
  const title = input.title.trim();
  if (!title) throw new Error("Title is required.");
  if (Number.isNaN(input.startsAt.getTime())) {
    throw new Error("Start date/time is required.");
  }

  const [row] = await db
    .update(programs)
    .set({
      title,
      location: input.location?.trim() || null,
      startsAt: input.startsAt,
      endsAt: input.endsAt ?? null,
      details: input.details?.trim() || null,
      isPublic: Boolean(input.isPublic),
      updatedAt: new Date(),
    })
    .where(eq(programs.id, id))
    .returning();
  if (!row) throw new Error("Program not found.");
  return row;
}

export async function deleteProgram(id: string) {
  const [row] = await db.delete(programs).where(eq(programs.id, id)).returning();
  return row ?? null;
}

export async function listRsvpsForProgram(programId: string) {
  return db
    .select({
      id: rsvps.id,
      programId: rsvps.programId,
      userId: rsvps.userId,
      coming: rsvps.coming,
      practiceSaturday: rsvps.practiceSaturday,
      programSaturday: rsvps.programSaturday,
      programSunday: rsvps.programSunday,
      needHousing: rsvps.needHousing,
      housingDays: rsvps.housingDays,
      housingPeople: rsvps.housingPeople,
      notes: rsvps.notes,
      updatedAt: rsvps.updatedAt,
      userName: users.name,
      userEmail: users.email,
    })
    .from(rsvps)
    .innerJoin(users, eq(rsvps.userId, users.id))
    .where(eq(rsvps.programId, programId))
    .orderBy(asc(users.name));
}

export async function getUserRsvp(programId: string, userId: string) {
  const [row] = await db
    .select()
    .from(rsvps)
    .where(and(eq(rsvps.programId, programId), eq(rsvps.userId, userId)))
    .limit(1);
  return row ?? null;
}

function parseYesNo(value: FormDataEntryValue | null, label: string): YesNo {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "yes" || raw === "no") return raw;
  throw new Error(`${label} must be yes or no.`);
}

export function rsvpInputFromForm(formData: FormData) {
  const coming = parseYesNo(formData.get("coming"), "Coming");
  const practiceSaturday = parseYesNo(
    formData.get("practiceSaturday"),
    "Practice Saturday",
  );
  const programSaturday = parseYesNo(
    formData.get("programSaturday"),
    "Program Saturday",
  );
  const programSunday = parseYesNo(
    formData.get("programSunday"),
    "Program Sunday",
  );
  const needHousing = parseYesNo(formData.get("needHousing"), "Need housing");
  const housingDays = String(formData.get("housingDays") ?? "").trim();
  const housingPeopleRaw = String(formData.get("housingPeople") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  let housingPeople: number | null = null;
  if (needHousing === "yes") {
    if (!housingDays) {
      throw new Error("Housing days are required when housing is needed.");
    }
    housingPeople = Number(housingPeopleRaw || "0");
    if (!Number.isInteger(housingPeople) || housingPeople < 1) {
      throw new Error("Housing people must be a whole number of at least 1.");
    }
  }

  return {
    coming,
    practiceSaturday,
    programSaturday,
    programSunday,
    needHousing,
    housingDays: needHousing === "yes" ? housingDays : null,
    housingPeople: needHousing === "yes" ? housingPeople : null,
    notes: notes || null,
  };
}

export async function upsertRsvp(input: {
  programId: string;
  userId: string;
  coming: YesNo;
  practiceSaturday: YesNo;
  programSaturday: YesNo;
  programSunday: YesNo;
  needHousing: YesNo;
  housingDays?: string | null;
  housingPeople?: number | null;
  notes?: string | null;
}) {
  const existing = await getUserRsvp(input.programId, input.userId);
  if (existing) {
    const [row] = await db
      .update(rsvps)
      .set({
        coming: input.coming,
        practiceSaturday: input.practiceSaturday,
        programSaturday: input.programSaturday,
        programSunday: input.programSunday,
        needHousing: input.needHousing,
        housingDays: input.housingDays ?? null,
        housingPeople: input.housingPeople ?? null,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(rsvps.id, existing.id))
      .returning();
    return row;
  }

  const [row] = await db
    .insert(rsvps)
    .values({
      programId: input.programId,
      userId: input.userId,
      coming: input.coming,
      practiceSaturday: input.practiceSaturday,
      programSaturday: input.programSaturday,
      programSunday: input.programSunday,
      needHousing: input.needHousing,
      housingDays: input.housingDays ?? null,
      housingPeople: input.housingPeople ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  return row;
}

const PROGRAM_TZ = "America/Detroit";

const PROGRAM_WHEN_FULL: Intl.DateTimeFormatOptions = {
  timeZone: PROGRAM_TZ,
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

/** YYYY-MM-DD calendar day in America/Detroit (for same-day vs multi-day). */
function detroitDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PROGRAM_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatProgramWhen(startsAt: Date, endsAt?: Date | null): string {
  const start = startsAt.toLocaleString("en-US", PROGRAM_WHEN_FULL);
  if (!endsAt) return start;

  // Same calendar day: keep a compact "date … start – end time" range.
  // Multi-day (or overnight): include the full end datetime so the span is clear.
  if (detroitDayKey(startsAt) === detroitDayKey(endsAt)) {
    return `${start} – ${endsAt.toLocaleString("en-US", {
      timeZone: PROGRAM_TZ,
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }

  return `${start} – ${endsAt.toLocaleString("en-US", PROGRAM_WHEN_FULL)}`;
}

/** Compact calendar chip parts for public schedule cards (America/Detroit). */
export function formatProgramDateParts(startsAt: Date): {
  month: string;
  day: string;
  weekday: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Detroit",
    month: "short",
    day: "numeric",
    weekday: "short",
  }).formatToParts(startsAt);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    month: get("month").toUpperCase(),
    day: get("day"),
    weekday: get("weekday"),
  };
}

export function toDatetimeLocalValue(date: Date): string {
  // Render in America/Detroit for form inputs
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Detroit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function fromDatetimeLocalValue(value: string): Date {
  // Interpret form datetime-local as America/Detroit wall time
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/,
  );
  if (!match) return new Date(Number.NaN);
  const [, y, m, d, hh, mm] = match;
  // Approximate via locale formatter inverse using Date in UTC offset guess:
  // Build an ISO string with fixed -05:00/-04:00 is hard; use temporal-less approach:
  // Create a Date from the parts as if local VM, then adjust by Detroit offset.
  const asUtc = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
  );
  const probe = new Date(asUtc);
  const detroit = new Date(
    probe.toLocaleString("en-US", { timeZone: "America/Detroit" }),
  );
  const utc = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }));
  const offset = detroit.getTime() - utc.getTime();
  return new Date(asUtc - offset);
}
