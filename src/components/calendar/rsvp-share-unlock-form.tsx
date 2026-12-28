"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  unlockRsvpShareAction,
  type RsvpShareActionResult,
} from "@/lib/rsvp-share-actions";
import type { PublicShareProgram } from "@/lib/rsvp-share";

export function RsvpShareUnlockForm({
  token,
  program,
}: {
  token: string;
  program: PublicShareProgram;
}) {
  const router = useRouter();
  const action = unlockRsvpShareAction.bind(null, token);
  const [state, formAction, pending] = useActionState<
    RsvpShareActionResult | null,
    FormData
  >(action, null);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="public-rsvp public-rsvp--locked">
      <header className="public-rsvp__header">
        <p className="public-rsvp__eyebrow">Christian Choristers · RSVP</p>
        <h1>{program.title}</h1>
        <p className="muted">
          {program.whenLabel}
          {program.location ? ` · ${program.location}` : ""}
        </p>
      </header>
      <div className="auth-panel public-rsvp__unlock">
        <h2>Password required</h2>
        <p className="muted">
          This RSVP share link is password protected. Enter the password you
          were given.
        </p>
        <form className="form" action={formAction}>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </label>
          {state && !state.ok ? (
            <p className="form-error">{state.error}</p>
          ) : null}
          <button className="btn btn-dark" type="submit" disabled={pending}>
            {pending ? "Checking…" : "View RSVPs"}
          </button>
        </form>
      </div>
    </div>
  );
}
