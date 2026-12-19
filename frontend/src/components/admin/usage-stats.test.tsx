import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UsageStatsView, type LoadStats } from "./usage-stats";

const ready: LoadStats = async () => ({
  stats: {
    days: 3,
    daily: [
      { day: "2026-12-15", visitors: 1 },
      { day: "2026-12-16", visitors: 0 },
      { day: "2026-12-17", visitors: 4 },
    ],
    visitors: 4,
    returning_visitors: 1,
    return_rate: 0.25,
    spreads: [
      { spread: "daily", readings: 5 },
      { spread: "three", readings: 2 },
    ],
  },
});

describe("UsageStatsView", () => {
  it("US-24 AC1: shows daily visitors and the return rate", async () => {
    render(<UsageStatsView load={ready} />);

    expect(await screen.findByText("25%")).toBeInTheDocument();
    const daily = screen.getByRole("region", { name: "每日訪客" });
    const rows = within(daily).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("12/174");
    expect(rows).toHaveLength(3);
  });

  it("US-24 AC2: shows how often each spread was used", async () => {
    render(<UsageStatsView load={ready} />);

    const spreads = await screen.findByRole("region", {
      name: "各牌陣使用次數",
    });
    const rows = within(spreads).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("每日一牌5");
    expect(rows[1]).toHaveTextContent("三張牌陣2");
  });

  it("US-24 AC5: someone who is not the site owner sees the refusal, no numbers", async () => {
    const refused: LoadStats = async () => ({
      status: 403,
      message: "只有網站管理者可以查看使用數據",
    });
    render(<UsageStatsView load={refused} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "只有網站管理者可以查看使用數據",
    );
    expect(screen.queryByText("回訪比例")).toBeNull();
  });

  it("US-24 AC5: signed out, it asks to sign in", async () => {
    const signedOut: LoadStats = async () => ({
      status: 401,
      message: "請先登入",
    });
    render(<UsageStatsView load={signedOut} />);

    expect(await screen.findByRole("link", { name: "登入" })).toHaveAttribute(
      "href",
      "/login?next=%2Fadmin%2Fstats",
    );
  });
});
