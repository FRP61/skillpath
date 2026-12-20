from typing import Annotated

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
