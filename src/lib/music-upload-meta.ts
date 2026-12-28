import type { SongAssetKind } from "@/lib/music";
import { normalizeAssetLabel } from "@/lib/song-asset-pairs";

const AUDIO_EXT = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg"]);

function extensionOf(filename: string): string {
  const lower = filename.toLowerCase();
  const idx = lower.lastIndexOf(".");
  return idx >= 0 ? lower.slice(idx) : "";
}

/** Infer sheet PDF vs rehearsal audio from the filename extension. */
export function inferSongAssetKind(filename: string): SongAssetKind | null {
  const ext = extensionOf(filename);
  if (ext === ".pdf") return "sheet_pdf";
  if (AUDIO_EXT.has(ext)) return "rehearsal_audio";
  return null;
}

/**
 * Human title/label from a filename: strip extension, leading track numbers,
 * parenthetical voice parts, and turn separators into spaces.
 */
export function titleFromFilename(filename: string): string {
  const cleaned = filename
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^\d+\s*[-.]?\s*/i, "")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || filename;
}

export type BulkUploadFileMeta = {
  name: string;
  kind: SongAssetKind;
  label: string;
  title: string;
  groupKey: string;
};

export type BulkUploadSongGroup = {
  key: string;
  title: string;
  files: BulkUploadFileMeta[];
};

/** Build per-file metadata; skips unsupported extensions. */
export function describeUploadFile(filename: string): BulkUploadFileMeta | null {
  const kind = inferSongAssetKind(filename);
  if (!kind) return null;
  const title = titleFromFilename(filename);
  const groupKey = normalizeAssetLabel(filename) || title.toLowerCase();
  return {
    name: filename,
    kind,
    label: filename,
    title,
    groupKey,
  };
}

/**
 * Group files that likely belong to the same song (matching normalized names,
 * e.g. sheet PDF + rehearsal MP3). Prefer a PDF-derived title when present.
 */
export function groupUploadFiles(
  filenames: string[],
): {
  groups: BulkUploadSongGroup[];
  skipped: string[];
} {
  const skipped: string[] = [];
  const byKey = new Map<string, BulkUploadFileMeta[]>();

  for (const name of filenames) {
    const meta = describeUploadFile(name);
    if (!meta) {
      skipped.push(name);
      continue;
    }
    const list = byKey.get(meta.groupKey) ?? [];
    list.push(meta);
    byKey.set(meta.groupKey, list);
  }

  const groups: BulkUploadSongGroup[] = [];
  for (const [key, files] of byKey) {
    const sheet = files.find((f) => f.kind === "sheet_pdf");
    const title = (sheet ?? files[0])!.title;
    groups.push({ key, title, files });
  }

  groups.sort((a, b) => a.title.localeCompare(b.title));
  return { groups, skipped };
}
