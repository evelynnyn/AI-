import { expect, test } from "@playwright/test";

import { drawCards } from "./reading";

// Each test and step names the acceptance criterion it checks (see the GitHub issues).
// Needs the backend with LLM_PROVIDER=mock (see README); Supabase is not used by guests.

test("US-01 / US-02 / US-03 / US-04 / US-05 / US-06 / US-08 / US-09 / US-10 / US-13 / US-14 / US-25: a guest reads the daily card, asks a follow-up and finds it in history", async ({
  page,
}) => {
  test.skip(
    !process.env.E2E_SUPABASE,
    "set E2E_SUPABASE=1 with the backend running (LLM_PROVIDER=mock)",
  );

  await test.step("US-01 AC1 / AC2: the home page lists the spreads by deck and opens one", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /塔羅牌/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /雷諾曼/ })).toBeVisible();
    await page.getByRole("link", { name: /每日一牌/ }).click();
    // The dev server compiles the page on first visit, so allow extra time.
    await expect(page).toHaveURL(/\/reading\/daily$/, { timeout: 30_000 });
  });

  await test.step("US-02 AC5 / US-07 AC1: pick an example question and a reader", async () => {
    await page.getByRole("button", { name: "今天我需要留意什麼？" }).click();
    await page.getByRole("radio", { name: /魔術師/ }).click();
  });

  await test.step("US-03 AC2 / US-04 AC2 / US-05 AC1 / AC3: shuffle, pick from the fan and flip", async () => {
    await drawCards(page, 1);
  });

  await test.step("US-06 AC1: each card shows its position meaning and keywords", async () => {
    await expect(page.getByText("綜合解讀")).toBeVisible();
    await expect(page.getByText("今天值得留意的能量與提醒")).toBeVisible();
  });

  await test.step("US-08 AC1 / US-11 AC3: the AI reading streams in, marked as AI", async () => {
    const reader = page.getByRole("region", { name: "解讀師的話" });
    await expect(reader.getByText("測試用的假解讀")).toBeVisible({
      timeout: 15_000,
    });
    await expect(reader.getByText("解讀由 AI 產生")).toBeVisible();
  });

  await test.step("US-10 AC1 / US-09 AC1: tap a suggested follow-up", async () => {
    const chat = page.getByRole("region", { name: "追問解讀師" });
    await chat.getByRole("button", { name: "我該主動一點嗎？" }).click();
    await expect(chat.getByText("你問「我該主動一點嗎？」")).toBeVisible({
      timeout: 15_000,
    });
    await expect(chat.getByText("還可以追問 4 次")).toBeVisible();
  });

  await test.step("US-13 AC10 / US-14 AC4: the guest's reading is in this browser's history", async () => {
    await page.goto("/readings");
    await expect(
      page.getByText("紀錄只保存在這台裝置的瀏覽器中"),
    ).toBeVisible();
    await page.getByRole("button", { name: /今天我需要留意什麼？/ }).click();
    await expect(page.getByText("測試用的假解讀")).toBeVisible();
    await expect(page.getByText("你問「我該主動一點嗎？」")).toBeVisible();
  });

  await test.step("US-25 AC2: today's daily card comes back instead of a new draw", async () => {
    await page.goto("/reading/daily");
    await expect(page.getByText("今天的牌已經抽好了")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText("測試用的假解讀")).toBeVisible();
    await expect(page.getByRole("button", { name: "開始洗牌" })).toHaveCount(0);
  });

  await test.step("US-25 AC5: without the guest history, this device's copy still blocks a second draw", async () => {
    // As if the card had been drawn signed in: only the device copy is left.
    await page.evaluate(() => localStorage.removeItem("star-tarot:readings"));
    await page.goto("/reading/daily");
    await expect(page.getByText("今天的牌已經抽好了")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: "開始洗牌" })).toHaveCount(0);
  });
});
