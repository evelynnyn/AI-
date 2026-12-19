"""AI reader endpoints. Open to guests: reading without an account is allowed."""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials

from app.auth import bearer_scheme, get_current_user
from app.config import get_settings
from app.llm import LLMError, LLMProvider, get_provider
from app.schemas.ai import (
    AiReadingRequest,
    FollowUpRequest,
    PracticeRequest,
    Suggestions,
    SuggestionsRequest,
)
from app.services import ai
from app.services.usage import UsageLimiter, UsageLimitError, client_ip

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])

NDJSON = "application/x-ndjson; charset=utf-8"


# One provider (and its HTTP connection pool) per settings, reused across requests.
_providers: dict[str, LLMProvider] = {}


def get_llm_provider() -> LLMProvider:
    settings = get_settings()
    key = settings.model_dump_json()
    try:
        if key not in _providers:
            _providers[key] = get_provider(settings)
        return _providers[key]
    except LLMError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=ai.friendly_message(exc)
        ) from exc


ProviderDep = Annotated[LLMProvider, Depends(get_llm_provider)]

# One limiter per settings, shared by all requests (US-21, US-22).
_limiters: dict[str, UsageLimiter] = {}


def get_usage_limiter() -> UsageLimiter:
    settings = get_settings()
    key = f"{settings.ai_daily_limit_per_visitor}/{settings.ai_daily_limit_site}"
    if key not in _limiters:
        _limiters[key] = UsageLimiter(
            settings.ai_daily_limit_per_visitor, settings.ai_daily_limit_site
        )
    return _limiters[key]


def get_visitor(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> str:
    """Signed-in users are counted by account; guests by IP, so clearing cookies or
    opening a new tab does not reset the count (US-21 AC4)."""
    if credentials is not None:
        try:
            return f"user:{get_current_user(credentials).id}"
        except HTTPException:
            pass  # an expired or bad token counts as a guest
    headers = {k.lower(): v for k, v in request.headers.items()}
    peer = request.client.host if request.client else None
    return "ip:" + client_ip(headers, peer, get_settings().trust_proxy_headers)


LimiterDep = Annotated[UsageLimiter, Depends(get_usage_limiter)]
VisitorDep = Annotated[str, Depends(get_visitor)]


def _limit_reached(exc: UsageLimitError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=str(exc))


def _stream(body: AsyncIterator[bytes]) -> StreamingResponse:
    return StreamingResponse(body, media_type=NDJSON, headers={"Cache-Control": "no-store"})


@router.post("/reading", response_class=StreamingResponse)
def reading(
    data: AiReadingRequest, provider: ProviderDep, limiter: LimiterDep, visitor: VisitorDep
) -> StreamingResponse:
    try:
        body = ai.reading_stream(provider, data)  # invalid requests fail here and are not counted
    except ai.InvalidAiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    if not ai.mentions_crisis([data.question]):
        try:
            limiter.use_reading(visitor)
        except UsageLimitError as exc:
            raise _limit_reached(exc) from exc
    return _stream(body)


@router.post("/follow-up", response_class=StreamingResponse)
def follow_up(
    data: FollowUpRequest, provider: ProviderDep, limiter: LimiterDep
) -> StreamingResponse:
    try:
        body = ai.follow_up_stream(provider, data)
    except ai.InvalidAiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    texts = [data.question, *(t.question for t in data.history), data.follow_up]
    if not ai.mentions_crisis(texts):
        try:
            limiter.use_site()
        except UsageLimitError as exc:
            raise _limit_reached(exc) from exc
    return _stream(body)


@router.post("/practice", response_class=StreamingResponse)
def practice(
    data: PracticeRequest, provider: ProviderDep, limiter: LimiterDep
) -> StreamingResponse:
    """Practice mode: feedback on the learner's own reading (US-27)."""
    try:
        body = ai.practice_stream(provider, data)
    except ai.InvalidAiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    if not ai.mentions_crisis([data.question, data.user_reading]):
        try:
            limiter.use_site()
        except UsageLimitError as exc:
            raise _limit_reached(exc) from exc
    return _stream(body)


@router.post("/follow-up/suggestions", response_model=Suggestions)
async def suggestions(
    data: SuggestionsRequest, provider: ProviderDep, limiter: LimiterDep
) -> Suggestions:
    try:
        limiter.use_site()
        use_ai = True
    except UsageLimitError:
        use_ai = False
    try:
        return await ai.suggest_follow_ups(provider, data, use_ai=use_ai)
    except ai.InvalidAiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
