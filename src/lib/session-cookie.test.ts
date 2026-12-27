import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SESSION_COOKIE_NAME,
  safeAuthReturnPath,
  sessionCookieClearOptions,
  sessionCookieSetOptions,
} from "@/lib/session-cookie";

describe("safeAuthReturnPath", () => {
  it("allows auth pages and preserves login next query", () => {
    assert.equal(safeAuthReturnPath(null), "/login");
    assert.equal(safeAuthReturnPath("/login"), "/login");
    assert.equal(
      safeAuthReturnPath("/login?next=%2Fapp%2Fmusic"),
      "/login?next=%2Fapp%2Fmusic",
    );
    assert.equal(safeAuthReturnPath("/forgot-password"), "/forgot-password");
    assert.equal(
      safeAuthReturnPath("/invite/abc_def-123"),
      "/invite/abc_def-123",
    );
    assert.equal(
      safeAuthReturnPath("/reset-password/tok"),
      "/reset-password/tok",
    );
  });

  it("rejects open redirects and member app paths", () => {
    assert.equal(safeAuthReturnPath("https://evil.test"), "/login");
    assert.equal(safeAuthReturnPath("//evil.test"), "/login");
    assert.equal(safeAuthReturnPath("/app"), "/login");
    assert.equal(safeAuthReturnPath("/app/admin"), "/login");
    assert.equal(safeAuthReturnPath("/invite/../login"), "/login");
  });
});

describe("session cookie options", () => {
  it("exports the expected cookie name", () => {
    assert.equal(SESSION_COOKIE_NAME, "cc_session");
  });

  it("clears with the same path/sameSite as set", () => {
    const set = sessionCookieSetOptions(new Date("2030-01-01T00:00:00Z"));
    const clear = sessionCookieClearOptions();
    assert.equal(clear.path, set.path);
    assert.equal(clear.sameSite, set.sameSite);
    assert.equal(clear.httpOnly, set.httpOnly);
    assert.equal(clear.secure, set.secure);
    assert.ok(clear.expires.getTime() < Date.now());
  });
});
