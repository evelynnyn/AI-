"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { createBrowserApiClient } from "@/lib/api/browser";
import { errorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/types";
import { SPREADS, isSpreadId } from "@/lib/tarot/spreads";

export type UsageStats = components["schemas"]["UsageStats"];

type State =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error"; message: string }
  | { kind: "ready"; stats: UsageStats };

export type LoadStats = () => Promise<
  { stats: UsageStats } | { status: number; message: string }
>;

const loadFromApi: LoadStats = async () => {
  const { data, error, response } = await createBrowserApiClient().GET(
    "/api/v1/usage-stats",
    { params: { query: { days: 30 } } },
  );
  if (data) return { stats: data };
  return { status: response.status, message: errorMessage(error) };
};

const percent = (rate: number) => `${Math.round(rate * 100)}%`;
const shortDay = (day: string) => day.slice(5).replace("-", "/");

/** Daily visitors, returning visitors and readings per spread, for the site owner (US-24). */
export function UsageStatsView({ load = loadFromApi }: { load?: LoadStats }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    load()
      .then((result) => {
        if (!live) return;
        if ("stats" in result) setState({ kind: "ready", stats: result.stats });
        else if (result.status === 401) setState({ kind: "signed-out" });
        else setState({ kind: "error", message: result.message });
      })
      .catch(() => live && setState({ kind: "error", message: "無法連線" }));
    return () => {
      live = false;
    };
  }, [load]);

  return (
    <div className="mx-auto max-w-2xl pt-8">
      <h1 className="font-serif-tc text-cream title-glow text-center text-3xl font-bold tracking-[0.15em]">
        使用數據
      </h1>
      <p className="text-muted-foreground mt-2 text-center text-sm">
        最近 30
        天。只記錄匿名的瀏覽器代號、造訪與牌陣，不含問題、解讀或電子郵件。
      </p>

      {state.kind === "loading" && (
        <p className="text-muted-foreground mt-16 text-center text-sm">
          讀取中…
        </p>
      )}
      {state.kind === "signed-out" && (
        <p className="text-muted-foreground mt-16 text-center text-sm">
          請先
          <Link
            href="/login?next=%2Fadmin%2Fstats"
            className="text-champagne mx-1 underline-offset-4 hover:underline"
          >
            登入
          </Link>
          管理者帳號。
        </p>
      )}
      {state.kind === "error" && (
        <p role="alert" className="text-destructive mt-16 text-center text-sm">
          {state.message}
        </p>
      )}
      {state.kind === "ready" && <StatsBody stats={state.stats} />}
    </div>
  );
}

function StatsBody({ stats }: { stats: UsageStats }) {
  const busiest = Math.max(1, ...stats.daily.map((d) => d.visitors));
  const mostUsed = Math.max(1, ...stats.spreads.map((s) => s.readings));
  return (
    <>
      <dl className="mt-8 grid grid-cols-3 gap-3 text-center">
        {[
          ["訪客", String(stats.visitors)],
          ["回訪訪客", String(stats.returning_visitors)],
          ["回訪比例", percent(stats.return_rate)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="border-champagne/30 bg-surface/50 rounded-2xl border px-2 py-4"
          >
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="text-cream font-display mt-1 text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8" aria-label="每日訪客">
        <h2 className="font-serif-tc text-champagne text-base font-bold tracking-[0.15em]">
          每日訪客
        </h2>
        <ol className="mt-3 flex flex-col gap-1">
          {[...stats.daily].reverse().map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2 text-xs"
            >
              <span className="text-muted-foreground">{shortDay(d.day)}</span>
              <span className="bg-abyss/60 h-2 overflow-hidden rounded-full">
                <span
                  className="bg-champagne block h-full rounded-full"
                  style={{ width: `${(d.visitors / busiest) * 100}%` }}
                />
              </span>
              <span className="text-cream text-right">{d.visitors}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-label="各牌陣使用次數">
        <h2 className="font-serif-tc text-champagne text-base font-bold tracking-[0.15em]">
          各牌陣使用次數
        </h2>
        {stats.spreads.length === 0 ? (
          <p className="text-muted-foreground mt-3 text-sm">
            這段期間還沒有人完成占卜。
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {stats.spreads.map((s) => (
              <li
                key={s.spread}
                className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-2 text-sm"
              >
                <span className="text-cream">
                  {isSpreadId(s.spread) ? SPREADS[s.spread].nameZh : s.spread}
                </span>
                <span className="bg-abyss/60 h-2 overflow-hidden rounded-full">
                  <span
                    className="bg-champagne block h-full rounded-full"
                    style={{ width: `${(s.readings / mostUsed) * 100}%` }}
                  />
                </span>
                <span className="text-cream text-right">{s.readings}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
