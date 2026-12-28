import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatProgramWhen, fromDatetimeLocalValue } from "@/lib/programs";

describe("formatProgramWhen", () => {
  it("formats start only when there is no end", () => {
    const startsAt = fromDatetimeLocalValue("2026-12-27T19:00");
    const text = formatProgramWhen(startsAt, null);
    assert.equal(text, "Sun, Dec 27, 2026, 7:00 PM");
  });

  it("keeps a compact same-day end time", () => {
    const startsAt = fromDatetimeLocalValue("2026-12-27T14:00");
    const endsAt = fromDatetimeLocalValue("2026-12-27T16:30");
    const text = formatProgramWhen(startsAt, endsAt);
    assert.equal(text, "Sun, Dec 27, 2026, 2:00 PM – 4:30 PM");
  });

  it("includes the full end datetime for multi-day events", () => {
    const startsAt = fromDatetimeLocalValue("2026-12-27T19:00");
    const endsAt = fromDatetimeLocalValue("2026-12-28T21:00");
    const text = formatProgramWhen(startsAt, endsAt);
    assert.equal(
      text,
      "Sun, Dec 27, 2026, 7:00 PM – Mon, Dec 28, 2026, 9:00 PM",
    );
  });

  it("treats overnight spans as multi-day", () => {
    const startsAt = fromDatetimeLocalValue("2026-06-06T20:00");
    const endsAt = fromDatetimeLocalValue("2026-06-07T01:00");
    const text = formatProgramWhen(startsAt, endsAt);
    assert.equal(
      text,
      "Sat, Jun 6, 2026, 8:00 PM – Sun, Jun 7, 2026, 1:00 AM",
    );
  });
});
