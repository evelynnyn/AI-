from collections.abc import Iterator

import pytest

from app.routers import ai as ai_router


@pytest.fixture(autouse=True)
def fresh_usage_limits() -> Iterator[None]:
    """Each test starts with today's AI usage at zero (US-21, US-22)."""
    ai_router._limiters.clear()
    yield
    ai_router._limiters.clear()
