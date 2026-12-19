import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { MAX_FOLLOW_UPS, PRACTICE_MAX, QUESTION_MAX } from "./limits";

// Regenerated with `npm run gen:api` whenever the backend schemas change.
const schemas = JSON.parse(
  readFileSync(join(process.cwd(), "..", "backend", "openapi.json"), "utf8"),
).components.schemas;

/** maxLength / maxItems of a property, also when it is optional (anyOf with null). */
function limit(
  schema: string,
  property: string,
  key: "maxLength" | "maxItems",
) {
  const prop = schemas[schema].properties[property];
  return (
    prop[key] ?? prop.anyOf?.find((p: Record<string, number>) => p[key])?.[key]
  );
}

describe("limits", () => {
  it("US-02 AC4: the 200-character question limit is the one the API enforces", () => {
    expect(limit("ReadingCreate", "question", "maxLength")).toBe(QUESTION_MAX);
    expect(limit("FollowUpRequest", "follow_up", "maxLength")).toBe(
      QUESTION_MAX,
    );
  });

  it("US-14 AC3: five follow-ups on screen is the most the API will save", () => {
    expect(limit("ReadingUpdate", "follow_ups", "maxItems")).toBe(
      MAX_FOLLOW_UPS,
    );
  });

  it("US-27 AC3: the 500-character practice reading is the limit the API enforces", () => {
    expect(limit("PracticeRequest", "user_reading", "maxLength")).toBe(
      PRACTICE_MAX,
    );
  });
});
