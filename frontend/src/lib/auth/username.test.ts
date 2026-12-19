import { describe, expect, it } from "vitest";

import { displayName, usernameSchema, usernameToEmail } from "./username";

describe("username", () => {
  it("US-29 AC12: names differing only in case are the same account", () => {
    expect(usernameToEmail("Luna")).toBe("luna@users.star-tarot.example");
    expect(usernameToEmail(" luna ")).toBe(usernameToEmail("LUNA"));
  });

  it("US-29 AC12: usernames are 3 to 20 letters, digits or underscores", () => {
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(21)).success).toBe(false);
    expect(usernameSchema.safeParse("luna@mail").success).toBe(false);
    expect(usernameSchema.safeParse("star_tarot_2026").success).toBe(true);
  });

  it("US-29 AC13: the header shows the username, never the internal address", () => {
    expect(
      displayName({
        email: "luna@users.star-tarot.example",
        user_metadata: { username: "Luna" },
      }),
    ).toBe("Luna");
    expect(
      displayName({
        email: "luna@users.star-tarot.example",
        user_metadata: {},
      }),
    ).toBe("luna");
  });
});
