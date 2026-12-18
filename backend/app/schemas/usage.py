"""Usage numbers for the site owner (US-24). Events carry no free text at all, so a
question, a reading or an email cannot be sent along (AC3)."""

from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, model_validator

from app.catalog import SpreadId

UsageEventName = Literal["visit", "reading_completed"]


class UsageEventCreate(BaseModel):
    # Unknown fields (a question, an email…) are rejected rather than ignored.
    model_config = ConfigDict(extra="forbid")

    visitor_id: UUID
    event: UsageEventName
    spread: SpreadId | None = None

    @model_validator(mode="after")
    def spread_only_for_readings(self) -> "UsageEventCreate":
        if (self.event == "reading_completed") != (self.spread is not None):
            raise ValueError("只有完成占卜的事件要附上牌陣")
        return self


class UsageEventRow(BaseModel):
    day: date
    visitor_id: UUID
    event: UsageEventName
    spread: str | None = None


class DailyVisitors(BaseModel):
    day: date
    visitors: int


class SpreadUsage(BaseModel):
    spread: str
    readings: int


class UsageStats(BaseModel):
    days: int
    daily: list[DailyVisitors]
    visitors: int
    returning_visitors: int
    # Share of visitors who came back on another day in the period, 0–1.
    return_rate: float
    spreads: list[SpreadUsage]
