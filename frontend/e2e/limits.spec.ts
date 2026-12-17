import { expect, test } from "@playwright/test";

import { drawCards } from "./reading";

// Each test names the acceptance criterion it checks (see the GitHub issues).
// The limit itself is counted by the backend (backend/tests/unit/test_usage.py); here the
// AI endpoint answers as it does once the limit is reached.

test("US-21 AC2 / US-22 AC3: at today's limit the cards and summary still show, with no retry", async ({
  page,
}) => {
  await page.route("**/api/v1/ai/reading", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({
        detail:
          "今天的解讀次數用完了，明天再來吧。這次的牌義與綜合解讀仍然可以看。",
      }),
    }),
  );

  await page.goto("/reading/three");
  await page.getByLabel("你想問什麼？").fill("這個月的工作運勢如何？");
  await drawCards(page, 3);

  const reader = page.getByRole("region", { name: "解讀師的話" });
  await expect(reader.getByText("今天的解讀次數用完了")).toBeVisible({
    timeout: 15_000,
  });
  await expect(reader.getByRole("button", { name: "再試一次" })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "綜合解讀", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3 }).filter({ hasText: /正位|逆位/ }),
  ).toHaveCount(3);
});
