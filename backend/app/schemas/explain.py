from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints


class ExplainRequest(BaseModel):
    explanation: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=40, max_length=2000)
    ]


class Gap(BaseModel):
    point: str
    start_seconds: int | None  # where the video covers it, when a transcript backs it


class ExplainResponse(BaseModel):
    verdict: Literal["solid", "partly", "off"]
    got_right: list[str]
    gaps: list[Gap]
    next_step: str
