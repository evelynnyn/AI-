"""Daily AI usage limits: per visitor (US-21) and for the whole site (US-22).

Counts live in this server process and start over at midnight Taiwan time. One
process is enough for the free hosting plan; a restart also starts the counts over.
"""

from collections.abc import Callable
from datetime import date, datetime
from threading import Lock
from zoneinfo import ZoneInfo

TAIPEI = ZoneInfo("Asia/Taipei")

VISITOR_LIMIT_MESSAGE = "今天的解讀次數用完了，明天再來吧。這次的牌義與綜合解讀仍然可以看。"
SITE_LIMIT_MESSAGE = "解讀師今天休息了，明天再來吧。這次的牌義與綜合解讀仍然可以看。"


def taipei_today() -> date:
    return datetime.now(TAIPEI).date()


class UsageLimitError(Exception):
    """The visitor or the site has used today's AI readings."""

    def __init__(self, message: str, status_code: int) -> None:
        super().__init__(message)
        self.status_code = status_code


class UsageLimiter:
    def __init__(
        self,
        per_visitor: int,
        per_site: int,
        today: Callable[[], date] = taipei_today,
    ) -> None:
        self.per_visitor = per_visitor
        self.per_site = per_site
        self._today = today
        self._lock = Lock()
        self._day: date | None = None
        self._visitors: dict[str, int] = {}
        self._site = 0

    def _start_day(self) -> None:
        today = self._today()
        if today != self._day:
            self._day, self._visitors, self._site = today, {}, 0

    def _check_site(self) -> None:
        if self._site >= self.per_site:
            raise UsageLimitError(SITE_LIMIT_MESSAGE, 503)

    def use_reading(self, visitor: str) -> None:
        """Count one main reading for this visitor; raise when a limit is reached."""
        with self._lock:
            self._start_day()
            self._check_site()
            if self._visitors.get(visitor, 0) >= self.per_visitor:
                raise UsageLimitError(VISITOR_LIMIT_MESSAGE, 429)
            self._visitors[visitor] = self._visitors.get(visitor, 0) + 1
            self._site += 1

    def use_site(self) -> None:
        """Count one other AI call (follow-up, suggestions) against the site limit."""
        with self._lock:
            self._start_day()
            self._check_site()
            self._site += 1


def client_ip(headers: dict[str, str], peer: str | None, trust_proxy: bool) -> str:
    """The visitor's IP. Behind a hosting proxy the peer is the proxy, so the first
    X-Forwarded-For entry is used, but only when the proxy is trusted to set it."""
    if trust_proxy:
        forwarded = headers.get("x-forwarded-for", "")
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return peer or "unknown"
