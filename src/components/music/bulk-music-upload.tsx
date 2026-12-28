"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  describeUploadFile,
  groupUploadFiles,
  type BulkUploadFileMeta,
  type BulkUploadSongGroup,
} from "@/lib/music-upload-meta";

type FileStatus = "queued" | "uploading" | "done" | "error";

type SelectedFile = {
  id: string;
  file: File;
  meta: BulkUploadFileMeta;
};

type FileProgress = {
  id: string;
  name: string;
  kind: BulkUploadFileMeta["kind"];
  songTitle: string;
  status: FileStatus;
  error?: string;
};

type PreviewGroup = {
  key: string;
  title: string;
  items: SelectedFile[];
};

async function createSong(input: {
  title: string;
  status: "active" | "archive";
}): Promise<{ id: string }> {
  const response = await fetch("/api/music/songs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; song?: { id: string }; error?: string }
    | null;
  if (!response.ok || !payload?.song?.id) {
    throw new Error(payload?.error || "Could not create song.");
  }
  return payload.song;
}

async function uploadAsset(input: {
  songId: string;
  file: File;
  kind: BulkUploadFileMeta["kind"];
  label: string;
}): Promise<void> {
  const data = new FormData();
  data.set("kind", input.kind);
  data.set("label", input.label);
  data.set("file", input.file);
  const response = await fetch(`/api/music/songs/${input.songId}/assets`, {
    method: "POST",
    body: data,
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string }
    | null;
  if (!response.ok) {
    throw new Error(payload?.error || "Upload failed.");
  }
}

function buildSelected(files: File[]): {
  selected: SelectedFile[];
  skipped: string[];
} {
  const skipped: string[] = [];
  const selected: SelectedFile[] = [];
  files.forEach((file, index) => {
    const meta = describeUploadFile(file.name);
    if (!meta) {
      skipped.push(file.name);
      return;
    }
    selected.push({
      id: `${index}-${file.name}-${file.size}-${file.lastModified}`,
      file,
      meta,
    });
  });
  return { selected, skipped };
}

function buildPreviewGroups(selected: SelectedFile[]): PreviewGroup[] {
  const names = selected.map((item) => item.meta.name);
  const { groups } = groupUploadFiles(names);
  const remaining = new Map<string, SelectedFile[]>();
  for (const item of selected) {
    const list = remaining.get(item.meta.groupKey) ?? [];
    list.push(item);
    remaining.set(item.meta.groupKey, list);
  }

  return groups
    .map((group: BulkUploadSongGroup) => {
      const items = remaining.get(group.key) ?? [];
      remaining.delete(group.key);
      return { key: group.key, title: group.title, items };
    })
    .filter((group) => group.items.length > 0);
}

export function BulkMusicUpload() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"active" | "archive">("archive");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<FileProgress[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { selected, skipped, groups } = useMemo(() => {
    const built = buildSelected(files);
    return {
      selected: built.selected,
      skipped: built.skipped,
      groups: buildPreviewGroups(built.selected),
    };
  }, [files]);

  const fileCount = selected.length;
  const busy = pending;

  return (
    <div className="form music-form music-bulk">
      <p className="muted">
        Select many PDFs and rehearsal audio files. Matching names (for example
        a PDF and MP3 for the same piece) are grouped into one song. Titles and
        asset kinds come from filenames; status defaults to archive.
      </p>

      <div className="music-form__row">
        <label>
          Status for new songs
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value === "active" ? "active" : "archive")
            }
            disabled={busy}
          >
            <option value="archive">Archive</option>
            <option value="active">Active</option>
          </select>
        </label>
        <label>
          Files
          <input
            type="file"
            multiple
            accept=".pdf,.mp3,.wav,.m4a,.aac,.ogg,application/pdf,audio/*"
            disabled={busy}
            onChange={(event) => {
              const next = Array.from(event.target.files ?? []);
              setFiles(next);
              setProgress([]);
              setSummary(null);
              setError(null);
            }}
          />
        </label>
      </div>

      {skipped.length > 0 ? (
        <p className="form-error">
          Skipped unsupported files: {skipped.join(", ")}
        </p>
      ) : null}

      {groups.length > 0 ? (
        <div className="music-bulk__preview">
          <p className="muted">
            {groups.length} song{groups.length === 1 ? "" : "s"} · {fileCount}{" "}
            file{fileCount === 1 ? "" : "s"}
          </p>
          <ul className="music-bulk__groups">
            {groups.map((group) => (
              <li key={group.key}>
                <strong>{group.title}</strong>
                <span className="muted">
                  {" "}
                  (
                  {group.items
                    .map((item) =>
                      item.meta.kind === "sheet_pdf" ? "PDF" : "audio",
                    )
                    .join(" + ")}
                  )
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {progress.length > 0 ? (
        <ul className="music-bulk__progress" aria-live="polite">
          {progress.map((row) => (
            <li
              key={row.id}
              className={`music-bulk__row music-bulk__row--${row.status}`}
            >
              <span className="music-bulk__row-name">
                {row.name}
                <span className="muted"> → {row.songTitle}</span>
              </span>
              <span className="music-bulk__row-status">
                {row.status === "queued"
                  ? "Queued"
                  : row.status === "uploading"
                    ? "Uploading…"
                    : row.status === "done"
                      ? "Done"
                      : row.error || "Failed"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {summary ? <p className="form-ok">{summary}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}

      <button
        className="btn btn-dark"
        type="button"
        disabled={busy || groups.length === 0}
        onClick={() => {
          setError(null);
          setSummary(null);
          const initial: FileProgress[] = groups.flatMap((group) =>
            group.items.map((item) => ({
              id: item.id,
              name: item.meta.name,
              kind: item.meta.kind,
              songTitle: group.title,
              status: "queued" as const,
            })),
          );
          setProgress(initial);

          startTransition(async () => {
            let okCount = 0;
            let failCount = 0;
            let songsCreated = 0;

            const patch = (id: string, next: Partial<FileProgress>) => {
              setProgress((prev) =>
                prev.map((row) => (row.id === id ? { ...row, ...next } : row)),
              );
            };

            for (const group of groups) {
              let songId: string | null = null;
              try {
                const song = await createSong({
                  title: group.title,
                  status,
                });
                songId = song.id;
                songsCreated += 1;
              } catch (err) {
                const message =
                  err instanceof Error ? err.message : "Could not create song.";
                for (const item of group.items) {
                  patch(item.id, { status: "error", error: message });
                  failCount += 1;
                }
                continue;
              }

              for (const item of group.items) {
                patch(item.id, { status: "uploading", error: undefined });
                try {
                  await uploadAsset({
                    songId,
                    file: item.file,
                    kind: item.meta.kind,
                    label: item.meta.label,
                  });
                  patch(item.id, { status: "done" });
                  okCount += 1;
                } catch (err) {
                  patch(item.id, {
                    status: "error",
                    error:
                      err instanceof Error ? err.message : "Upload failed.",
                  });
                  failCount += 1;
                }
              }
            }

            setSummary(
              `Finished: ${okCount} file${okCount === 1 ? "" : "s"} uploaded across ${songsCreated} song${songsCreated === 1 ? "" : "s"}${failCount ? `; ${failCount} failed` : ""}.`,
            );
            if (failCount && okCount === 0) {
              setError("Bulk upload failed. See per-file errors above.");
            }
            setFiles([]);
            router.refresh();
          });
        }}
      >
        {busy ? "Uploading…" : "Upload selected files"}
      </button>
    </div>
  );
}
