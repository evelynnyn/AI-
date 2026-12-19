"""Turns usage events into the numbers on the stats page (US-24)."""

from collections import Counter, defaultdict
from datetime import date, timedelta
from uuid import UUID

from app.schemas.usage import DailyVisitors, SpreadUsage, UsageEventRow, UsageStats


def summarize(rows: list[UsageEventRow], days: int, today: date) -> UsageStats:
    """Daily visitors (every day of the period, zeros included), how many visitors came
    back on another day, and readings per spread, most used first."""
    visit_days: dict[UUID, set[date]] = defaultdict(set)
    per_day: dict[date, set[UUID]] = defaultdict(set)
    spreads: Counter[str] = Counter()
    for row in rows:
        if row.event == "visit":
            visit_days[row.visitor_id].add(row.day)
            per_day[row.day].add(row.visitor_id)
        elif row.spread:
            spreads[row.spread] += 1

    period = [today - timedelta(days=offset) for offset in range(days - 1, -1, -1)]
    visitors = len(visit_days)
    returning = sum(1 for seen in visit_days.values() if len(seen) >= 2)
    return UsageStats(
        days=days,
        daily=[DailyVisitors(day=d, visitors=len(per_day.get(d, ()))) for d in period],
        visitors=visitors,
        returning_visitors=returning,
        return_rate=round(returning / visitors, 3) if visitors else 0.0,
        spreads=[
            SpreadUsage(spread=s, readings=n)
            for s, n in sorted(spreads.items(), key=lambda item: (-item[1], item[0]))
        ],
    )
