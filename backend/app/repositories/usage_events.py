from typing import Protocol

from postgrest.exceptions import APIError
from pydantic import TypeAdapter
from supabase import Client

from app.schemas.usage import UsageEventCreate, UsageEventRow

_rows = TypeAdapter(list[UsageEventRow])


class NotStatsAdminError(PermissionError):
    pass


class UsageEventsRepository(Protocol):
    def record(self, event: UsageEventCreate) -> None: ...

    def since(self, days: int) -> list[UsageEventRow]: ...


class SupabaseUsageEventsRepository:
    """Goes through the two database functions; the table itself has no RLS policies."""

    def __init__(self, client: Client) -> None:
        self._client = client

    def record(self, event: UsageEventCreate) -> None:
        self._client.rpc(
            "record_usage_event",
            {"p_visitor": str(event.visitor_id), "p_event": event.event, "p_spread": event.spread},
        ).execute()

    def since(self, days: int) -> list[UsageEventRow]:
        try:
            response = self._client.rpc("usage_events_since", {"p_days": days}).execute()
        except APIError as exc:
            if exc.code == "42501":
                raise NotStatsAdminError(str(exc.message)) from exc
            raise
        return _rows.validate_python(response.data)
