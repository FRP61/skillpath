from typing import Annotated

from pydantic import BaseModel, StringConstraints


class AskTutor(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


class Citation(BaseModel):
    number: int  # the [n] marker in the answer
    start_seconds: int
    end_seconds: int
    quote: str  # the transcript text the citation points at


class TutorResponse(BaseModel):
    answer: str
    from_source: bool  # true only when at least one citation is backed by the transcript
    citations: list[Citation]
