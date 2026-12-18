"""Usage events against a local Supabase (US-24). Making a stats admin needs the local
service_role key in SUPABASE_SERVICE_ROLE_KEY; it is used only here, never by the app."""

import os
from uuid import uuid4

import pytest
from supabase import create_client

from app.config import get_settings
from app.db.supabase import create_anon_client, create_user_client
from app.repositories.usage_events import NotStatsAdminError, SupabaseUsageEventsRepository
from app.schemas.usage import UsageEventCreate
from tests.integration.test_readings_rls import sign_up, supabase_is_running

pytestmark = pytest.mark.integration

if not supabase_is_running():
    pytest.skip("local Supabase is not running", allow_module_level=True)


def make_admin(user_id: str) -> None:
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    assert key, "set SUPABASE_SERVICE_ROLE_KEY to the local key from `supabase status`"
    admin = create_client(get_settings().supabase_url, key)
    admin.table("stats_admins").insert({"user_id": user_id}).execute()


def test_us24_ac1_ac2_admin_reads_one_visit_per_day_and_the_readings() -> None:
    events = SupabaseUsageEventsRepository(create_anon_client())
    visitor = uuid4()
    events.record(UsageEventCreate(visitor_id=visitor, event="visit"))
    events.record(UsageEventCreate(visitor_id=visitor, event="visit"))  # same day: kept once
    events.record(UsageEventCreate(visitor_id=visitor, event="reading_completed", spread="three"))

    user_id, token = sign_up()
    make_admin(user_id)
    rows = [
        r
        for r in SupabaseUsageEventsRepository(create_user_client(token)).since(1)
        if r.visitor_id == visitor
    ]

    assert sorted((r.event, r.spread) for r in rows) == [
        ("reading_completed", "three"),
        ("visit", None),
    ]


def test_us24_ac5_signed_in_user_who_is_not_admin_cannot_read_events() -> None:
    _, token = sign_up()

    with pytest.raises(NotStatsAdminError):
        SupabaseUsageEventsRepository(create_user_client(token)).since(30)


def test_us24_ac3_ac5_table_cannot_be_read_or_written_directly() -> None:
    anon = create_anon_client()
    _, token = sign_up()
    user = create_user_client(token)

    assert anon.table("usage_events").select("*").execute().data == []
    assert user.table("usage_events").select("*").execute().data == []
    assert user.table("stats_admins").select("*").execute().data == []
    with pytest.raises(Exception, match="row-level security"):
        anon.table("usage_events").insert({"visitor_id": str(uuid4()), "event": "visit"}).execute()
    with pytest.raises(Exception, match="row-level security"):
        user.table("stats_admins").insert({"user_id": str(uuid4())}).execute()
