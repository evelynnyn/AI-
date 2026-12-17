import { describe, expect, it } from "vitest";

import { isSpreadId } from "./spreads";

describe("isSpreadId", () => {
  it("US-01 AC3: the four spreads are valid ids", () => {
    for (const id of ["daily", "three", "lenormand-three", "lenormand-nine"]) {
      expect(isSpreadId(id)).toBe(true);
    }
  });

  it.each(["constructor", "toString", "__proto__", "hasOwnProperty", "nope"])(
    "US-01 AC3: %s is not a spread, so its page is a 404",
    (id) => {
      expect(isSpreadId(id)).toBe(false);
    },
  );
});
