import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideAuthGate } from "@/lib/auth-gate";

describe("decideAuthGate", () => {
  it("sends visitors without a cookie from /app to /login", () => {
    assert.deepEqual(
      decideAuthGate({ pathname: "/app", hasSessionCookie: false }),
      { type: "redirect", location: "/login" },
    );
    assert.deepEqual(
      decideAuthGate({
        pathname: "/app/music",
        hasSessionCookie: false,
      }),
      {
        type: "redirect",
        location: `/login?next=${encodeURIComponent("/app/music")}`,
      },
    );
  });

  it("does not treat cookie presence as logged-in on auth pages", () => {
    for (const pathname of [
      "/login",
      "/forgot-password",
      "/invite/abc",
      "/reset-password/abc",
    ]) {
      assert.deepEqual(
        decideAuthGate({ pathname, hasSessionCookie: true }),
        { type: "next" },
        pathname,
      );
    }
  });

  it("lets /app through when a cookie is present (Node validates)", () => {
    assert.deepEqual(
      decideAuthGate({ pathname: "/app", hasSessionCookie: true }),
      { type: "next" },
    );
  });
});
