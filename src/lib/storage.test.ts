import assert from "node:assert/strict";
import path from "path";
import { describe, it, before, after } from "node:test";
import { absoluteUploadPath, uploadsRoot } from "./storage";

describe("absoluteUploadPath", () => {
  const previous = process.env.UPLOADS_DIR;

  before(() => {
    process.env.UPLOADS_DIR = "/tmp/cc-uploads-test-root";
  });

  after(() => {
    if (previous === undefined) {
      delete process.env.UPLOADS_DIR;
    } else {
      process.env.UPLOADS_DIR = previous;
    }
  });

  it("resolves safe relative paths under the uploads root", () => {
    const absolute = absoluteUploadPath("vault/doc.pdf");
    assert.equal(absolute, path.join(uploadsRoot(), "vault/doc.pdf"));
    assert.equal(
      absoluteUploadPath("songs/abc-rehearsal.mp3"),
      path.join(uploadsRoot(), "songs/abc-rehearsal.mp3"),
    );
  });

  it("rejects empty, absolute, and null-byte paths", () => {
    assert.equal(absoluteUploadPath(""), null);
    assert.equal(absoluteUploadPath("/etc/passwd"), null);
    assert.equal(absoluteUploadPath("/vault/doc.pdf"), null);
    assert.equal(absoluteUploadPath("vault/\0evil.pdf"), null);
  });

  it("rejects path traversal that escapes the uploads root", () => {
    assert.equal(absoluteUploadPath("../etc/passwd"), null);
    assert.equal(absoluteUploadPath("vault/../../etc/passwd"), null);
    assert.equal(absoluteUploadPath("suggestions/../../../etc/passwd"), null);
    assert.equal(absoluteUploadPath(".."), null);
  });

  it("allows relative paths that normalize but stay inside the root", () => {
    assert.equal(
      absoluteUploadPath("vault/../songs/a.mp3"),
      path.join(uploadsRoot(), "songs/a.mp3"),
    );
  });
});
