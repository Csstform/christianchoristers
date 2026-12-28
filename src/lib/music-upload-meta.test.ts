import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  describeUploadFile,
  groupUploadFiles,
  inferSongAssetKind,
  titleFromFilename,
} from "./music-upload-meta";

describe("inferSongAssetKind", () => {
  it("maps pdf and audio extensions", () => {
    assert.equal(inferSongAssetKind("Sheet.pdf"), "sheet_pdf");
    assert.equal(inferSongAssetKind("rehearsal.MP3"), "rehearsal_audio");
    assert.equal(inferSongAssetKind("take.m4a"), "rehearsal_audio");
    assert.equal(inferSongAssetKind("notes.docx"), null);
  });
});

describe("titleFromFilename", () => {
  it("strips track numbers, extensions, and voice parts", () => {
    assert.equal(
      titleFromFilename("01 when he shall come (sat).mp3"),
      "when he shall come",
    );
    assert.equal(
      titleFromFilename("When-He-Shall-Come.pdf"),
      "When He Shall Come",
    );
  });
});

describe("describeUploadFile", () => {
  it("returns null for unsupported types", () => {
    assert.equal(describeUploadFile("photo.png"), null);
  });

  it("fills kind, label, and group key", () => {
    const meta = describeUploadFile("13 resurrection power.mp3");
    assert.ok(meta);
    assert.equal(meta.kind, "rehearsal_audio");
    assert.equal(meta.label, "13 resurrection power.mp3");
    assert.equal(meta.groupKey, "resurrection power");
  });
});

describe("groupUploadFiles", () => {
  it("pairs matching pdf and audio under one song title", () => {
    const { groups, skipped } = groupUploadFiles([
      "When-He-Shall-Come.pdf",
      "01 when he shall come (sat).mp3",
      "readme.txt",
      "Resurrection Power.pdf",
      "13 resurrection power.mp3",
    ]);

    assert.deepEqual(skipped, ["readme.txt"]);
    assert.equal(groups.length, 2);

    const when = groups.find((g) => /when he shall come/i.test(g.title));
    const resurrection = groups.find((g) => /resurrection power/i.test(g.title));
    assert.ok(when);
    assert.ok(resurrection);
    assert.equal(when.files.length, 2);
    assert.equal(resurrection.files.length, 2);
    assert.ok(when.files.some((f) => f.kind === "sheet_pdf"));
    assert.ok(when.files.some((f) => f.kind === "rehearsal_audio"));
  });

  it("keeps unmatched files as their own groups", () => {
    const { groups } = groupUploadFiles([
      "Only Sheet.pdf",
      "Different Audio.mp3",
    ]);
    assert.equal(groups.length, 2);
  });
});
