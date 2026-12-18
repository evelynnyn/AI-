import { UsageStatsView } from "@/components/admin/usage-stats";

export const metadata = { title: "使用數據 · 星語塔羅" };

/** For the site owner; the backend answers 403 to everyone else (US-24 AC5). */
export default function StatsPage() {
  return <UsageStatsView />;
}
