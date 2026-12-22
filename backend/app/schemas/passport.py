from datetime import date
from typing import Annotated

from pydantic import BaseModel, StringConstraints


class PassportRequest(BaseModel):
    # Left out: the name stays as it was. Empty: no name. No control or direction characters.
    name: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, max_length=60, pattern=r"^[^\p{C}]*$")
        ]
        | None
    ) = None


class PassportLink(BaseModel):
    token: str
    name: str | None


class ProvenSkill(BaseModel):
    name: str
    passed_on: date | None  # the day the quiz was passed
    quiz_correct: int | None
    quiz_total: int | None
    practice_passed: bool


class ProvenGoal(BaseModel):
    goal: str
    skills: list[ProvenSkill]


class PassportView(BaseModel):
    name: str | None
    level: int
    xp: int
    goals: list[ProvenGoal]
