"""Basic usage numbers (US-24): anonymous events in, totals out for the site owner."""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import CurrentUser, get_current_user
from app.db.supabase import create_anon_client, create_user_client
from app.repositories.usage_events import (
    NotStatsAdminError,
    SupabaseUsageEventsRepository,
    UsageEventsRepository,
)
from app.schemas.usage import UsageEventCreate, UsageStats
from app.services.usage import taipei_today
from app.services.usage_stats import summarize

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1", tags=["usage"])


def get_event_repository() -> UsageEventsRepository:
    return SupabaseUsageEventsRepository(create_anon_client())


def get_stats_repository(
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> UsageEventsRepository:
    return SupabaseUsageEventsRepository(create_user_client(user.access_token))


@router.post("/usage-events", status_code=status.HTTP_204_NO_CONTENT)
def record_usage_event(
    event: UsageEventCreate,
    repository: Annotated[UsageEventsRepository, Depends(get_event_repository)],
) -> None:
    # Counting is best effort: a failure here must never affect the visitor.
    try:
        repository.record(event)
    except Exception:
        logger.exception("could not record usage event")


@router.get("/usage-stats", response_model=UsageStats)
def usage_stats(
    repository: Annotated[UsageEventsRepository, Depends(get_stats_repository)],
    days: Annotated[int, Query(ge=1, le=90)] = 30,
) -> UsageStats:
    try:
        rows = repository.since(days)
    except NotStatsAdminError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="只有網站管理者可以查看使用數據"
        ) from exc
    return summarize(rows, days, taipei_today())
