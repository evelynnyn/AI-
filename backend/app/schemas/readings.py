from datetime import datetime
from typing import Annotated, Self

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.catalog import ReaderId, SpreadId

MAX_FOLLOW_UPS = 5
MAX_SUGGESTIONS = 3
# Longest AI reading and follow-up answer kept; the AI endpoints accept the same (US-09).
MAX_INTERPRETATION = 10_000
MAX_ANSWER = 5_000

# US-02 AC3: a question of only spaces is blank, so strip before checking the length.
# What a learner writes in practice mode (US-27).
MAX_PRACTICE = 500
PracticeText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_PRACTICE)
]
Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class DrawnCard(BaseModel):
    # Position id from the spread (e.g. "past"); card id from backend/app/catalog.
    position: str = Field(min_length=1, max_length=20)
    card_id: str = Field(min_length=1, max_length=40)
    reversed: bool = False


class FollowUp(BaseModel):
    question: Question
    answer: str = Field(max_length=MAX_ANSWER)


class ReadingCreate(BaseModel):
    question: Question
    spread: SpreadId
    reader: ReaderId = "high-priestess"
    cards: list[DrawnCard] = Field(min_length=1, max_length=9)
    interpretation: str | None = Field(default=None, max_length=MAX_INTERPRETATION)
    suggestions: list[str] = Field(default_factory=list, max_length=MAX_SUGGESTIONS)
    follow_ups: list[FollowUp] = Field(default_factory=list, max_length=MAX_FOLLOW_UPS)


class ReadingUpdate(BaseModel):
    """Fields filled in after the cards are drawn (US-14). Omitted fields stay as they are."""

    interpretation: str | None = Field(default=None, max_length=MAX_INTERPRETATION)
    suggestions: list[str] | None = Field(default=None, max_length=MAX_SUGGESTIONS)
    follow_ups: list[FollowUp] | None = Field(default=None, max_length=MAX_FOLLOW_UPS)

    @model_validator(mode="after")
    def lists_are_not_null(self) -> Self:
        # Omitting a list keeps it; sending null would break the NOT NULL column (US-14 AC7).
        for name in ("suggestions", "follow_ups"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} 不能是 null")
        return self


class Reading(BaseModel):
    id: str
    user_id: str
    question: str
    spread: SpreadId
    reader: ReaderId
    cards: list[DrawnCard]
    interpretation: str | None
    suggestions: list[str]
    follow_ups: list[FollowUp]
    created_at: datetime
