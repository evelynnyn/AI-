"""Daily AI usage limits. Each test name starts with the acceptance criterion it checks."""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers.ai import get_llm_provider, get_usage_limiter, get_visitor
from app.services.usage import (
    SITE_LIMIT_MESSAGE,
    VISITOR_LIMIT_MESSAGE,
    UsageLimiter,
    UsageLimitError,
    client_ip,
)
from tests.unit.test_ai_api import THREE, RecordingProvider, follow_up_body, lines


class Clock:
    def __init__(self) -> None:
        self.day = date(2026, 12, 21)

    def __call__(self) -> date:
        return self.day


@pytest.fixture
def setup() -> tuple[RecordingProvider, UsageLimiter, Clock, dict[str, str]]:
    provider = RecordingProvider()
    clock = Clock()
    limiter = UsageLimiter(per_visitor=10, per_site=12, today=clock)
    visitor = {"key": "ip:1.2.3.4"}
    app.dependency_overrides[get_llm_provider] = lambda: provider
    app.dependency_overrides[get_usage_limiter] = lambda: limiter
    app.dependency_overrides[get_visitor] = lambda: visitor["key"]
    yield provider, limiter, clock, visitor
    app.dependency_overrides.clear()


def read(body: dict[str, object] = THREE):  # type: ignore[no-untyped-def]
    return TestClient(app).post("/api/v1/ai/reading", json=body)


# US-21 每位訪客每日上限


def test_us21_ac1_ten_readings_a_day_are_answered(setup) -> None:  # type: ignore[no-untyped-def]
    provider, *_ = setup

    responses = [read() for _ in range(10)]

    assert all(lines(r.text)[-1] == {"done": True} for r in responses)
    assert len(provider.calls) == 10


def test_us21_ac2_the_eleventh_reading_returns_429_without_calling_the_ai(setup) -> None:  # type: ignore[no-untyped-def]
    provider, *_ = setup
    for _ in range(10):
        read()

    response = read()

    assert response.status_code == 429
    assert response.json() == {"detail": VISITOR_LIMIT_MESSAGE}
    assert len(provider.calls) == 10


def test_us21_ac3_the_count_starts_over_after_midnight_in_taiwan(setup) -> None:  # type: ignore[no-untyped-def]
    _, _, clock, _ = setup
    for _ in range(10):
        read()
    assert read().status_code == 429

    clock.day = date(2026, 12, 22)

    assert read().status_code == 200


def test_us21_ac4_each_visitor_has_their_own_count(setup) -> None:  # type: ignore[no-untyped-def]
    _, _, _, visitor = setup
    for _ in range(10):
        read()

    visitor["key"] = "user:alice"

    assert read().status_code == 200


def test_us21_ac4_guests_are_told_apart_by_ip_and_only_trusted_proxies_set_it() -> None:
    headers = {"x-forwarded-for": "203.0.113.9, 10.0.0.2"}

    assert client_ip(headers, "10.0.0.1", trust_proxy=True) == "203.0.113.9"
    # Without a trusted proxy the header could be faked to get a fresh count.
    assert client_ip(headers, "10.0.0.1", trust_proxy=False) == "10.0.0.1"
    assert client_ip({}, None, trust_proxy=True) == "unknown"


def test_us21_ac5_a_crisis_question_still_gets_the_helplines_after_the_limit(setup) -> None:  # type: ignore[no-untyped-def]
    for _ in range(10):
        read()

    response = read({**THREE, "question": "活不下去了，該怎麼辦"})

    assert response.status_code == 200
    assert lines(response.text)[0]["crisis"] is True


def test_us21_ac6_invalid_requests_do_not_use_up_readings(setup) -> None:  # type: ignore[no-untyped-def]
    for _ in range(15):
        assert read({**THREE, "cards": THREE["cards"][:2]}).status_code == 400  # type: ignore[index]

    assert read().status_code == 200


# US-22 全站每日上限


def test_us22_ac1_readings_work_while_the_site_is_under_its_limit() -> None:
    limiter = UsageLimiter(per_visitor=10, per_site=3, today=Clock())

    for name in ["a", "b", "c"]:
        limiter.use_reading(f"ip:{name}")


def test_us22_ac2_at_the_site_limit_readings_and_follow_ups_get_503_without_the_ai(setup) -> None:  # type: ignore[no-untyped-def]
    provider, limiter, _, visitor = setup
    for i in range(12):
        visitor["key"] = f"ip:10.0.0.{i}"
        read()
    calls = len(provider.calls)

    reading = read()
    follow_up = TestClient(app).post("/api/v1/ai/follow-up", json=follow_up_body())

    assert reading.status_code == 503
    assert reading.json() == {"detail": SITE_LIMIT_MESSAGE}
    assert follow_up.status_code == 503
    assert len(provider.calls) == calls


def test_us22_ac3_at_the_site_limit_suggestions_fall_back_without_the_ai(setup) -> None:  # type: ignore[no-untyped-def]
    provider, limiter, _, visitor = setup
    for i in range(12):
        visitor["key"] = f"ip:10.0.0.{i}"
        read()
    calls = len(provider.calls)

    response = TestClient(app).post(
        "/api/v1/ai/follow-up/suggestions", json={**THREE, "ai_reading": "解讀"}
    )

    assert response.status_code == 200
    assert response.json()["generated"] is False
    assert len(response.json()["suggestions"]) == 3
    assert len(provider.calls) == calls


def test_us22_ac4_the_site_count_starts_over_after_midnight_in_taiwan() -> None:
    clock = Clock()
    limiter = UsageLimiter(per_visitor=10, per_site=1, today=clock)
    limiter.use_site()
    with pytest.raises(UsageLimitError) as exc:
        limiter.use_site()
    assert exc.value.status_code == 503

    clock.day = date(2026, 12, 22)

    limiter.use_site()
