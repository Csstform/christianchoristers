"use client";

import { useCallback, useEffect, useState } from "react";
import { RsvpTable } from "@/components/calendar/rsvp-table";
import type { PublicRsvpRow, PublicShareProgram } from "@/lib/rsvp-share";

const POLL_MS = 20_000;

type LiveState = {
  program: PublicShareProgram;
  rows: PublicRsvpRow[];
  updatedAt: string | null;
};

export function PublicRsvpLive({
  token,
  initial,
}: {
  token: string;
  initial: LiveState;
}) {
  const [state, setState] = useState<LiveState>(initial);
  const [status, setStatus] = useState<"live" | "refreshing" | "error">("live");
  const [lastChecked, setLastChecked] = useState<Date>(() => new Date());

  const refresh = useCallback(async () => {
    setStatus((prev) => (prev === "error" ? "refreshing" : prev));
    try {
      const res = await fetch(`/api/rsvp-share/${encodeURIComponent(token)}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (res.status === 401) {
        // Password required again — reload to show unlock form.
        window.location.reload();
        return;
      }
      if (res.status === 404) {
        setStatus("error");
        return;
      }
      if (!res.ok) {
        setStatus("error");
        return;
      }
      const data = (await res.json()) as {
        program: PublicShareProgram;
        rows: PublicRsvpRow[];
        updatedAt: string | null;
      };
      setState({
        program: data.program,
        rows: data.rows,
        updatedAt: data.updatedAt,
      });
      setLastChecked(new Date());
      setStatus("live");
    } catch {
      setStatus("error");
    }
  }, [token]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void refresh();
    }, POLL_MS);

    function onVisibility() {
      if (document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  const checkedLabel = lastChecked.toLocaleTimeString("en-US", {
    timeZone: "America/Detroit",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="public-rsvp">
      <header className="public-rsvp__header">
        <p className="public-rsvp__eyebrow">Christian Choristers · RSVP</p>
        <h1>{state.program.title}</h1>
        <p className="muted">
          {state.program.whenLabel}
          {state.program.location ? ` · ${state.program.location}` : ""}
        </p>
        {state.program.details ? (
          <p className="public-rsvp__details">{state.program.details}</p>
        ) : null}
      </header>

      <div className="public-rsvp__livebar" aria-live="polite">
        <span
          className={
            status === "error"
              ? "public-rsvp__dot public-rsvp__dot--error"
              : "public-rsvp__dot"
          }
        />
        {status === "error"
          ? "Could not refresh — will retry"
          : `Live · updated ${checkedLabel} ET`}
        <button
          className="btn btn-ghost public-rsvp__refresh"
          type="button"
          onClick={() => void refresh()}
        >
          Refresh
        </button>
      </div>

      <section className="public-rsvp__table" aria-label="RSVP list">
        <RsvpTable
          rows={state.rows.map((row) => ({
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
          }))}
          audience="outside"
        />
      </section>
    </div>
  );
}
