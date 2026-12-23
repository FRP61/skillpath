from random import shuffle
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class RoadmapSkill(BaseModel):
    name: Name
    description: Description
    requires: list[str] = []


class RoadmapOutput(BaseModel):
    skills: Annotated[list[RoadmapSkill], Field(min_length=5, max_length=15)]

    @model_validator(mode="after")
    def check_graph(self) -> "RoadmapOutput":
        by_key = {skill.name.casefold(): skill for skill in self.skills}
        if len(by_key) != len(self.skills):
            raise ValueError("duplicate skill names")

        # Resolve every requirement to the exact name of another skill.
        for skill in self.skills:
            resolved = []
            for required in skill.requires:
                target = by_key.get(required.strip().casefold())
                if target is None:
                    raise ValueError(f"unknown skill in requires: {required!r}")
                if target is skill:
                    raise ValueError(f"skill requires itself: {skill.name!r}")
                if target.name in resolved:
                    raise ValueError(f"repeated requirement in {skill.name!r}")
                resolved.append(target.name)
            skill.requires = resolved

        self._check_no_cycle()
        return self

    def _check_no_cycle(self) -> None:
        # Kahn's algorithm: if some skills can never be reached, they sit on a cycle.
        waiting = {s.name: set(s.requires) for s in self.skills}
        while ready := [name for name, needs in waiting.items() if not needs]:
            for name in ready:
                del waiting[name]
            for needs in waiting.values():
                needs.difference_update(ready)
        if waiting:
            raise ValueError(f"requirements contain a cycle: {sorted(waiting)}")


class VideoPick(BaseModel):
    number: int  # position in the candidate list the model was shown
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = ""


class VideoChoice(BaseModel):
    """The model ranks numbers from a list we gave it. The service checks every number."""

    ranked: list[VideoPick]

    @field_validator("ranked")
    @classmethod
    def cut_long_lists(cls, value: list[VideoPick]) -> list[VideoPick]:
        return value[:20]  # a long answer is cut, not rejected: the service keeps at most three


class TutorAnswer(BaseModel):
    """The model's answer. `sources` are numbers of the excerpts it was shown, never times."""

    answer: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3000)]
    sources: list[int] = []


Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
Option = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


TRUTH = {"true": True, "yes": True, "false": False, "no": False}


class TextAnswered(BaseModel):
    """The right answer comes as text, not as a number: models get the number wrong and like
    one position. The server mixes the options."""

    prompt: Short
    correct: Option
    wrong: list[Option]

    @model_validator(mode="after")
    def different_options(self) -> "TextAnswered":
        options = [self.correct, *self.wrong]
        if len({o.casefold() for o in options}) != len(options):
            raise ValueError("options must be different")
        return self

    def mixed(self) -> tuple[list[str], int]:
        """The options in a random order and where the right one landed."""
        options = [self.correct, *self.wrong]
        shuffle(options)
        return options, options.index(self.correct)


class QuizQuestion(TextAnswered):
    type: Literal["choice", "true_false"]
    wrong: Annotated[list[Option], Field(min_length=1, max_length=3)]
    explanation: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)
    ]
    source: int | None = None  # number of the transcript excerpt it is based on, if any

    @model_validator(mode="before")
    @classmethod
    def booleans_as_words(cls, data: object) -> object:
        if isinstance(data, dict) and isinstance(data.get("correct"), bool):
            wrong = [str(not data["correct"])]
            return {**data, "correct": str(data["correct"]), "wrong": wrong}
        return data

    @model_validator(mode="after")
    def check_type(self) -> "QuizQuestion":
        if self.type == "choice":
            if len(self.wrong) < 2:
                raise ValueError("a choice question needs 2 or 3 wrong answers")
            return self
        words = [o.casefold() for o in (self.correct, *self.wrong)]
        if len(words) != 2 or {TRUTH.get(w) for w in words} != {True, False}:
            raise ValueError("a true/false question needs True and False")
        return self

    def mixed(self) -> tuple[list[str], int]:
        if self.type == "choice":
            return super().mixed()
        return ["True", "False"], 0 if TRUTH[self.correct.casefold()] else 1


class QuizOutput(BaseModel):
    questions: Annotated[list[QuizQuestion], Field(min_length=3, max_length=5)]

    @model_validator(mode="after")
    def check_unique_prompts(self) -> "QuizOutput":
        prompts = [q.prompt.casefold() for q in self.questions]
        if len(set(prompts)) != len(prompts):
            raise ValueError("duplicate question prompts")
        return self


class Card(BaseModel):
    front: Short
    back: Short


class CardsOutput(BaseModel):
    cards: Annotated[list[Card], Field(min_length=8, max_length=12)]

    @model_validator(mode="after")
    def check_unique_fronts(self) -> "CardsOutput":
        fronts = [c.front.casefold() for c in self.cards]
        if len(set(fronts)) != len(fronts):
            raise ValueError("duplicate card fronts")
        return self


class HomeworkOutput(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    task: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]
    steps: Annotated[list[Short], Field(min_length=2, max_length=6)]
    criteria: Annotated[
        list[
            Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
        ],
        Field(min_length=2, max_length=5),
    ]
    minutes: Annotated[int, Field(ge=5, le=120)]
    hint: Short

    @model_validator(mode="after")
    def check_unique_criteria(self) -> "HomeworkOutput":
        if len({c.casefold() for c in self.criteria}) != len(self.criteria):
            raise ValueError("duplicate criteria")
        return self


class Verdict(BaseModel):
    met: bool
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]


class ReviewOutput(BaseModel):
    criteria: Annotated[list[Verdict], Field(min_length=1, max_length=5)]  # one per criterion
    summary: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
    next_step: Short


class ExplainGap(BaseModel):
    point: Short
    source: int | None = None  # number of the transcript excerpt that covers it, if any


class ExplainOutput(BaseModel):
    verdict: Literal["solid", "partly", "off"]
    got_right: Annotated[list[Short], Field(max_length=5)]
    gaps: Annotated[list[ExplainGap], Field(max_length=5)]
    next_step: Short


class PlacementQuestion(TextAnswered):
    skill: int  # number of the skill in the list the model was given, from 1
    wrong: Annotated[list[Option], Field(min_length=2, max_length=3)]


class PlacementOutput(BaseModel):
    questions: Annotated[list[PlacementQuestion], Field(max_length=12)]


class LevelQuestion(TextAnswered):
    wrong: Annotated[list[Option], Field(min_length=2, max_length=3)]


class LevelTestOutput(BaseModel):
    questions: Annotated[list[LevelQuestion], Field(min_length=8, max_length=8)]

    @model_validator(mode="after")
    def check_unique_prompts(self) -> "LevelTestOutput":
        if len({q.prompt.casefold() for q in self.questions}) != len(self.questions):
            raise ValueError("duplicate question prompts")
        return self
