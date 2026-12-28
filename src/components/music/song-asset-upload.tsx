"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inferSongAssetKind } from "@/lib/music-upload-meta";

type RowStatus = {
  name: string;
  state: "uploading" | "done" | "error";
  error?: string;
};

export function SongAssetUpload({ songId }: { songId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [rows, setRows] = useState<RowStatus[]>([]);

  return (
    <form
      className="form music-upload"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setOk(null);
        setRows([]);
        const form = event.currentTarget;
        const data = new FormData(form);
        const kindFallback = String(data.get("kind") ?? "sheet_pdf");
        const labelOverride = String(data.get("label") ?? "").trim();
        const selected = data.getAll("file").filter((entry): entry is File => {
          return entry instanceof File && entry.size > 0;
        });

        if (selected.length === 0) {
          setError("Choose a file to upload.");
          return;
        }

        startTransition(async () => {
          const nextRows: RowStatus[] = selected.map((file) => ({
            name: file.name,
            state: "uploading" as const,
          }));
          setRows(nextRows);

          let okCount = 0;
          let failCount = 0;

          for (let i = 0; i < selected.length; i += 1) {
            const file = selected[i]!;
            const inferred = inferSongAssetKind(file.name);
            const kind =
              inferred ??
              (kindFallback === "rehearsal_audio"
                ? "rehearsal_audio"
                : "sheet_pdf");

            const body = new FormData();
            body.set("kind", kind);
            body.set("label", labelOverride || file.name);
            body.set("file", file);

            try {
              const response = await fetch(
                `/api/music/songs/${songId}/assets`,
                {
                  method: "POST",
                  body,
                },
              );
              const payload = (await response.json().catch(() => null)) as
                | { ok?: boolean; error?: string }
                | null;
              if (!response.ok) {
                throw new Error(payload?.error || "Upload failed.");
              }
              okCount += 1;
              setRows((prev) =>
                prev.map((row, idx) =>
                  idx === i ? { ...row, state: "done" } : row,
                ),
              );
            } catch (err) {
              failCount += 1;
              const message =
                err instanceof Error ? err.message : "Upload failed.";
              setRows((prev) =>
                prev.map((row, idx) =>
                  idx === i
                    ? { ...row, state: "error", error: message }
                    : row,
                ),
              );
            }
          }

          if (okCount > 0) {
            setOk(
              okCount === 1
                ? "File uploaded."
                : `${okCount} files uploaded.`,
            );
            form.reset();
            router.refresh();
          }
          if (failCount > 0) {
            setError(
              failCount === selected.length
                ? "Upload failed."
                : `${failCount} of ${selected.length} files failed.`,
            );
          }
        });
      }}
    >
      <div className="music-form__row">
        <label>
          Type
          <select name="kind" defaultValue="sheet_pdf">
            <option value="sheet_pdf">Sheet music (PDF)</option>
            <option value="rehearsal_audio">Rehearsal audio</option>
          </select>
        </label>
        <label>
          Label
          <input name="label" placeholder="Optional — defaults to filename" />
        </label>
      </div>
      <label>
        Files
        <input name="file" type="file" multiple required />
      </label>
      <p className="muted song-part__hint">
        You can select multiple files. Type is inferred from each extension when
        possible; the Type menu is the fallback.
      </p>
      {rows.length > 1 || (rows.length === 1 && rows[0]?.state !== "done") ? (
        <ul className="music-bulk__progress" aria-live="polite">
          {rows.map((row) => (
            <li
              key={row.name}
              className={`music-bulk__row music-bulk__row--${row.state}`}
            >
              <span className="music-bulk__row-name">{row.name}</span>
              <span className="music-bulk__row-status">
                {row.state === "uploading"
                  ? "Uploading…"
                  : row.state === "done"
                    ? "Done"
                    : row.error || "Failed"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {ok ? <p className="form-ok">{ok}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      <button className="btn btn-dark" type="submit" disabled={pending}>
        {pending ? "Uploading…" : "Upload"}
      </button>
    </form>
  );
}
