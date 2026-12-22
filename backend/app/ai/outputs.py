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


class QuizQuestion(BaseModel):
    type: Literal["choice", "true_false"]
    prompt: Short
    options: list[Option]
    correct_index: int
    explanation: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)
    ]
    source: int | None = None  # number of the transcript excerpt it is based on, if any

    @model_validator(mode="after")
    def check_options(self) -> "QuizQuestion":
        if not 0 <= self.correct_index < len(self.options):
            raise ValueError("correct_index does not point at an option")
        if self.type == "true_false":
            self._normalize_true_false()
        elif not 3 <= len(self.options) <= 4:
            raise ValueError("a choice question needs 3 or 4 options")
        elif len({o.casefold() for o in self.options}) != len(self.options):
            raise ValueError("options must be different")
        return self

    def _normalize_true_false(self) -> None:
        # Match the right answer by its text: the model may list False first or write Yes/No.
        words = [o.casefold() for o in self.options]
        is_true = [w in ("true", "yes") for w in words]
        if len(words) != 2 or sorted(is_true) != [False, True]:
            if len(words) != 2 or not all(w in ("true", "false", "yes", "no") for w in words):
                raise ValueError("true/false options must be True and False")
            raise ValueError("true/false options must be one true and one false")
        self.correct_index = 0 if is_true[self.correct_index] else 1
        self.options = ["True", "False"]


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


class PlacementQuestion(BaseModel):
    skill: int  # number of the skill in the list the model was given, from 1
    prompt: Short
    options: Annotated[list[Option], Field(min_length=3, max_length=4)]
    correct_index: int

    @model_validator(mode="after")
    def check_answer(self) -> "PlacementQuestion":
        if not 0 <= self.correct_index < len(self.options):
            raise ValueError("correct_index does not point at an option")
        if len({o.casefold() for o in self.options}) != len(self.options):
            raise ValueError("options must be different")
        return self


class PlacementOutput(BaseModel):
    questions: Annotated[list[PlacementQuestion], Field(max_length=12)]


class LevelQuestion(BaseModel):
    """The right answer comes as text, not as a number: models get the number wrong and like
    one position. The server mixes the options."""

    prompt: Short
    correct: Option
    wrong: Annotated[list[Option], Field(min_length=2, max_length=3)]

    @model_validator(mode="after")
    def check_options(self) -> "LevelQuestion":
        options = [self.correct, *self.wrong]
        if len({o.casefold() for o in options}) != len(options):
            raise ValueError("options must be different")
        return self


class LevelTestOutput(BaseModel):
    questions: Annotated[list[LevelQuestion], Field(min_length=8, max_length=8)]

    @model_validator(mode="after")
    def check_unique_prompts(self) -> "LevelTestOutput":
        if len({q.prompt.casefold() for q in self.questions}) != len(self.questions):
            raise ValueError("duplicate question prompts")
        return self
