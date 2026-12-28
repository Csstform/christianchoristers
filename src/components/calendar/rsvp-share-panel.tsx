"use client";

import { useActionState, useEffect, useState } from "react";
import {
  createRsvpShareLinkAction,
  revokeRsvpShareLinkAction,
  type RsvpShareActionResult,
} from "@/lib/rsvp-share-actions";

type ActiveShare = {
  id: string;
  createdAtLabel: string;
  hasPassword: boolean;
  createdByName: string | null;
};

export function RsvpSharePanel({
  programId,
  active,
}: {
  programId: string;
  active: ActiveShare | null;
}) {
  const createAction = createRsvpShareLinkAction.bind(null, programId);
  const revokeAction = revokeRsvpShareLinkAction.bind(null, programId);

  const [createState, createFormAction, createPending] = useActionState<
    RsvpShareActionResult | null,
    FormData
  >(createAction, null);
  const [revokeState, revokeFormAction, revokePending] = useActionState<
    RsvpShareActionResult | null,
    FormData
  >(revokeAction, null);

  const [copied, setCopied] = useState(false);
  const revokedOk = Boolean(revokeState?.ok);
  const shareUrl =
    !revokedOk && createState && createState.ok
      ? createState.shareUrl
      : undefined;

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyUrl() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      // Fallback: select the readonly input.
      const input = document.getElementById(
        "rsvp-share-url",
      ) as HTMLInputElement | null;
      input?.select();
    }
  }

  const feedback = revokeState ?? createState;

  return (
    <div className="rsvp-share-panel">
      <p className="muted">
        Create an unguessable link for outside people (hosts, coordinators) to
        view this program’s live RSVP list — no member login. Do not post the
        link publicly.
      </p>

      {active && !shareUrl ? (
        <div className="rsvp-share-status">
          <p>
            <strong>Active link</strong>
            {active.hasPassword ? " · password protected" : ""}
            <span className="muted">
              {" "}
              · created {active.createdAtLabel}
              {active.createdByName ? ` by ${active.createdByName}` : ""}
            </span>
          </p>
          <p className="muted">
            The full URL is only shown when you create or rotate a link. Rotate
            to mint a new URL (the old one stops working).
          </p>
          <form className="rsvp-share-actions" action={revokeFormAction}>
            <input type="hidden" name="shareId" value={active.id} />
            <button
              className="btn btn-ghost"
              type="submit"
              disabled={revokePending}
            >
              {revokePending ? "Revoking…" : "Revoke link"}
            </button>
          </form>
        </div>
      ) : null}

      {shareUrl ? (
        <div className="rsvp-share-url-box">
          <label htmlFor="rsvp-share-url">Share URL (copy now)</label>
          <div className="rsvp-share-url-row">
            <input
              id="rsvp-share-url"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button className="btn btn-dark" type="button" onClick={copyUrl}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      ) : null}

      <form className="form music-form rsvp-share-create" action={createFormAction}>
        <label>
          Optional password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Leave blank for link-only access"
            minLength={4}
          />
        </label>
        <div className="rsvp-share-actions">
          <button className="btn btn-dark" type="submit" disabled={createPending}>
            {createPending
              ? "Saving…"
              : active
                ? "Rotate link"
                : "Create share link"}
          </button>
        </div>
      </form>

      {feedback && feedback.ok && feedback.message ? (
        <p className="form-ok">{feedback.message}</p>
      ) : null}
      {feedback && !feedback.ok ? (
        <p className="form-error">{feedback.error}</p>
      ) : null}
    </div>
  );
}
