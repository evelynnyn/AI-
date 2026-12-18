"""Requests for the AI reader. The frontend sends only ids and the question (SEC-03);
card names, keywords and prompts are looked up on the server."""

from pydantic import BaseModel, Field

from app.catalog import ReaderId, SpreadId
from app.schemas.readings import MAX_ANSWER, MAX_INTERPRETATION, PracticeText, Question


class AiCard(BaseModel):
    card_id: str = Field(min_length=1, max_length=40)
    reversed: bool = False


class FollowUpTurn(BaseModel):
    question: Question
    answer: str = Field(min_length=1, max_length=MAX_ANSWER)


class AiReadingRequest(BaseModel):
    reader: ReaderId = "high-priestess"
    spread: SpreadId
    question: Question
    cards: list[AiCard] = Field(min_length=1, max_length=9)


class SuggestionsRequest(AiReadingRequest):
    ai_reading: str = Field(min_length=1, max_length=MAX_INTERPRETATION)


class FollowUpRequest(SuggestionsRequest):
    history: list[FollowUpTurn] = Field(default_factory=list)
    follow_up: Question


class PracticeRequest(AiReadingRequest):
    """Practice mode: the learner's own reading, for the reader to give feedback on (US-27)."""

    user_reading: PracticeText


class Suggestions(BaseModel):
    suggestions: list[str]
    # False when the AI failed and generic questions were used instead (US-10).
    generated: bool
