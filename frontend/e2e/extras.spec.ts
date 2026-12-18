import { expect, test } from "@playwright/test";

import { drawCards } from "./reading";

// Each test names the acceptance criteria it checks (see the GitHub issues).

test("US-26 AC1 / AC2 / AC4: the result saves as a 1080×1920 card, downloaded where sharing is not supported", async ({
  page,
}) => {
  // Desktop Chromium: no file sharing, so 分享 falls back to a download.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: undefined });
  });
  await page.goto("/reading/three");
  await page.getByLabel("你想問什麼？").fill("我跟小明還有機會嗎？");
  await drawCards(page, 3);

  await page.getByRole("button", { name: "存成圖卡" }).click();
  const preview = page.getByRole("img", { name: "分享圖卡預覽" });
  await expect(preview).toBeVisible({ timeout: 15_000 });
  const size = await preview.evaluate((img: HTMLImageElement) => [
    img.naturalWidth,
    img.naturalHeight,
  ]);
  expect(size).toEqual([1080, 1920]);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "分享" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /^star-tarot-\d{4}-\d{2}-\d{2}\.png$/,
  );
});

test("US-28 AC1 / AC2 / AC4: a guest's drawn card shows in the collection", async ({
  page,
}) => {
  await page.goto("/reading/three");
  await page.getByLabel("你想問什麼？").fill("這個月的工作運勢如何？");
  await drawCards(page, 3);
  const names = await page
    .getByRole("heading", { level: 3 })
    .filter({ hasText: /正位|逆位/ })
    .evaluateAll((hs) =>
      hs.map((h) => (h.firstChild?.textContent ?? "").trim()),
    );

  await page.goto("/collection");
  await expect(page.getByText("已收集 3 / 78 張")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(/依這台裝置瀏覽器裡的紀錄計算/)).toBeVisible();
  for (const name of names)
    await expect(
      page.getByRole("listitem", { name: `${name}：已收集` }),
    ).toBeVisible();
  await expect(page.getByRole("listitem", { name: "尚未收集" })).toHaveCount(
    75,
  );
});

test("US-24 AC4: with the usage counter blocked, the reading still works", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/v1/usage-events", (route) => route.abort());

  await page.goto("/reading/three");
  await page.getByLabel("你想問什麼？").fill("這個月的工作運勢如何？");
  await drawCards(page, 3);

  await expect(
    page.getByRole("heading", { name: "綜合解讀", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("US-27 AC1 / AC2: practice mode asks for my reading, gives feedback, then the full reading", async ({
  page,
}) => {
  test.skip(
    !process.env.E2E_SUPABASE,
    "set E2E_SUPABASE=1 with the backend running (LLM_PROVIDER=mock)",
  );
  await page.goto("/reading/three");
  await page.getByLabel("你想問什麼？").fill("這個月的工作運勢如何？");
  await page.getByRole("checkbox", { name: /練習模式/ }).check();
  await drawCards(page, 3);

  const practice = page.getByRole("region", { name: "練習模式" });
  await expect(practice).toBeVisible();
  await expect(page.getByRole("region", { name: "解讀師的話" })).toHaveCount(0);

  await practice.getByLabel("我的解讀").fill("第一張牌說我當初太衝動了。");
  await practice.getByRole("button", { name: "送出我的解讀" }).click();
  await expect(
    practice.getByRole("region", { name: "解讀師的回饋" }),
  ).toContainText("測試用的假回饋", { timeout: 15_000 });

  await expect(
    page
      .getByRole("region", { name: "解讀師的話" })
      .getByText("測試用的假解讀"),
  ).toBeVisible({ timeout: 15_000 });
});
