"""Usage numbers (US-24). Each test name starts with the acceptance criterion it checks."""

from collections.abc import Iterator
from datetime import date
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.main import app
from app.repositories.usage_events import NotStatsAdminError
from app.routers.usage_stats import get_event_repository, get_stats_repository
from app.schemas.usage import UsageEventCreate, UsageEventRow
from app.services.usage_stats import summarize

TODAY = date(2026, 12, 17)
A, B, C = (UUID(int=n) for n in (1, 2, 3))


def visit(visitor: UUID, day: int) -> UsageEventRow:
    return UsageEventRow(day=date(2026, 12, day), visitor_id=visitor, event="visit")


def reading(visitor: UUID, spread: str) -> UsageEventRow:
    return UsageEventRow(day=TODAY, visitor_id=visitor, event="reading_completed", spread=spread)


class FakeRepository:
    def __init__(self, rows: list[UsageEventRow] | None = None, admin: bool = True) -> None:
        self.recorded: list[UsageEventCreate] = []
        self.rows = rows or []
        self.admin = admin
        self.fail = False

    def record(self, event: UsageEventCreate) -> None:
        if self.fail:
            raise RuntimeError("database is down")
        self.recorded.append(event)

    def since(self, days: int) -> list[UsageEventRow]:
        if not self.admin:
            raise NotStatsAdminError("not an admin")
        return self.rows


@pytest.fixture
def repo() -> Iterator[FakeRepository]:
    fake = FakeRepository()
    app.dependency_overrides[get_event_repository] = lambda: fake
    app.dependency_overrides[get_stats_repository] = lambda: fake
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        id=str(uuid4()), email="owner@example.com", access_token="token"
    )
    yield fake
    app.dependency_overrides.clear()


client = TestClient(app)


def test_us24_ac1_daily_visitors_and_return_rate() -> None:
    rows = [visit(A, 15), visit(A, 17), visit(B, 17), visit(C, 16), visit(C, 16)]

    stats = summarize(rows, days=3, today=TODAY)

    assert [(d.day.day, d.visitors) for d in stats.daily] == [(15, 1), (16, 1), (17, 2)]
    assert stats.visitors == 3
    assert stats.returning_visitors == 1  # only A came on two different days
    assert stats.return_rate == pytest.approx(0.333)


def test_us24_ac1_no_visitors_gives_zeros_not_an_error() -> None:
    stats = summarize([], days=2, today=TODAY)

    assert [d.visitors for d in stats.daily] == [0, 0]
    assert stats.return_rate == 0.0


def test_us24_ac2_readings_per_spread_most_used_first() -> None:
    rows = [
        reading(A, "three"),
        reading(B, "daily"),
        reading(A, "daily"),
        reading(C, "lenormand-nine"),
    ]

    stats = summarize(rows, days=30, today=TODAY)

    assert [(s.spread, s.readings) for s in stats.spreads] == [
        ("daily", 2),
        ("lenormand-nine", 1),
        ("three", 1),
    ]


def test_us24_ac2_stats_endpoint_returns_the_summary(repo: FakeRepository) -> None:
    repo.rows = [visit(A, 17), reading(A, "three")]

    response = client.get("/api/v1/usage-stats", params={"days": 7})

    assert response.status_code == 200
    body = response.json()
    assert len(body["daily"]) == 7
    assert body["spreads"] == [{"spread": "three", "readings": 1}]


def test_us24_ac2_reading_event_is_recorded_with_its_spread(repo: FakeRepository) -> None:
    visitor = str(uuid4())
    response = client.post(
        "/api/v1/usage-events",
        json={"visitor_id": visitor, "event": "reading_completed", "spread": "three"},
    )

    assert response.status_code == 204
    assert [(str(e.visitor_id), e.event, e.spread) for e in repo.recorded] == [
        (visitor, "reading_completed", "three")
    ]


@pytest.mark.parametrize(
    "extra",
    [{"question": "我跟他會復合嗎？"}, {"email": "a@example.com"}, {"interpretation": "解讀"}],
)
def test_us24_ac3_events_with_a_question_reading_or_email_are_rejected(
    repo: FakeRepository, extra: dict[str, str]
) -> None:
    response = client.post(
        "/api/v1/usage-events", json={"visitor_id": str(uuid4()), "event": "visit", **extra}
    )

    assert response.status_code == 422
    assert repo.recorded == []


def test_us24_ac3_visit_cannot_carry_a_spread_and_readings_need_one(
    repo: FakeRepository,
) -> None:
    visitor = str(uuid4())
    assert (
        client.post(
            "/api/v1/usage-events",
            json={"visitor_id": visitor, "event": "visit", "spread": "three"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/usage-events", json={"visitor_id": visitor, "event": "reading_completed"}
        ).status_code
        == 422
    )


def test_us24_ac4_a_failed_recording_still_answers_204(repo: FakeRepository) -> None:
    repo.fail = True

    response = client.post(
        "/api/v1/usage-events", json={"visitor_id": str(uuid4()), "event": "visit"}
    )

    assert response.status_code == 204


def test_us24_ac5_non_admin_gets_403(repo: FakeRepository) -> None:
    repo.admin = False

    response = client.get("/api/v1/usage-stats")

    assert response.status_code == 403
    assert response.json() == {"detail": "只有網站管理者可以查看使用數據"}


def test_us24_ac5_signed_out_gets_401() -> None:
    assert client.get("/api/v1/usage-stats").status_code == 401
