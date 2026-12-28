import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { generateToken, hashToken, hmacSign } from "@/lib/crypto";
import {
  isSharePasswordUnlocked,
  projectMemberRsvpForPublic,
  rsvpShareAuthCookieValue,
  shareUrlForToken,
} from "@/lib/rsvp-share";

describe("rsvp share tokens", () => {
  it("generates opaque base64url tokens of sufficient length", () => {
    const token = generateToken(32);
    assert.match(token, /^[A-Za-z0-9_-]+$/);
    assert.ok(token.length >= 40);
  });

  it("hashes tokens so raw values are not recoverable", () => {
    const token = generateToken(32);
    const hashed = hashToken(token);
    assert.notEqual(hashed, token);
    assert.equal(hashed.length, 64);
    assert.equal(hashToken(token), hashed);
    assert.notEqual(hashToken(token + "x"), hashed);
  });

  it("builds share URLs under /rsvp/{token}", () => {
    const url = shareUrlForToken("abc_token-1");
    assert.match(url, /\/rsvp\/abc_token-1$/);
  });
});

describe("rsvp share public projection", () => {
  it("omits email and userId from the public row", () => {
    const row = projectMemberRsvpForPublic({
      id: "rsvp-1",
      userName: "Ada Singer",
      userEmail: "ada@example.com",
      userId: "user-secret",
      coming: "yes",
      practiceSaturday: "yes",
      programSaturday: "yes",
      programSunday: "no",
      needHousing: "yes",
      housingDays: "Fri–Sun",
      housingPeople: 2,
      notes: "Needs quiet room",
      updatedAt: new Date("2026-12-27T18:00:00.000Z"),
    });

    assert.equal(row.userName, "Ada Singer");
    assert.equal(row.coming, "yes");
    assert.equal(row.notes, "Needs quiet room");
    assert.equal(row.updatedAt, "2026-12-27T18:00:00.000Z");
    assert.equal(
      Object.prototype.hasOwnProperty.call(row, "userEmail"),
      false,
    );
    assert.equal(Object.prototype.hasOwnProperty.call(row, "userId"), false);
    assert.deepEqual(Object.keys(row).sort(), [
      "coming",
      "housingDays",
      "housingPeople",
      "id",
      "needHousing",
      "notes",
      "practiceSaturday",
      "programSaturday",
      "programSunday",
      "updatedAt",
      "userName",
    ]);
  });
});

describe("rsvp share password unlock cookie", () => {
  it("ties the unlock cookie to the specific raw token", () => {
    process.env.AUTH_SECRET = "test-auth-secret-for-rsvp-share";
    const a = rsvpShareAuthCookieValue("token-a");
    const b = rsvpShareAuthCookieValue("token-b");
    assert.notEqual(a, b);
    assert.equal(isSharePasswordUnlocked("token-a", a), true);
    assert.equal(isSharePasswordUnlocked("token-a", b), false);
    assert.equal(isSharePasswordUnlocked("token-a", undefined), false);
  });

  it("rejects an unkeyed SHA-256 of the URL token (password bypass)", () => {
    process.env.AUTH_SECRET = "test-auth-secret-for-rsvp-share";
    const rawToken = "leaked-share-token";
    const forgeable = createHash("sha256")
      .update(`rsvp-share-auth:${rawToken}`)
      .digest("hex");
    assert.equal(isSharePasswordUnlocked(rawToken, forgeable), false);

    const alsoForgeable = createHash("sha256")
      .update(`rsvp-share-auth:v1:${rawToken}`)
      .digest("hex");
    assert.equal(isSharePasswordUnlocked(rawToken, alsoForgeable), false);

    const signed = hmacSign(`rsvp-share-auth:v1:${rawToken}`);
    assert.equal(isSharePasswordUnlocked(rawToken, signed), true);
  });
});
