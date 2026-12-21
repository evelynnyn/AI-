import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("US-29 AC7: keeps paths on this site", () => {
    expect(safeNextPath("/readings?x=1")).toBe("/readings?x=1");
  });

  it.each([
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
  ])("US-29 AC7: falls back to the home page for %s", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });

  it.each(["/login", "/login?next=%2Freadings", "/auth/callback?code=x"])(
    "US-29 AC12: never sends a signed-in user back to %s",
    (value) => {
      expect(safeNextPath(value)).toBe("/");
    },
  );

  it("US-29 AC12: pages that only start with the same letters are kept", () => {
    expect(safeNextPath("/login-help")).toBe("/login-help");
  });
});
