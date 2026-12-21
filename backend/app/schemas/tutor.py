from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

# The answer language comes from this list only, never from free text, so it cannot carry
# instructions.
LANGUAGES = {
    "en": "English",
    "uk": "Ukrainian",
    "ru": "Russian",
    "es": "Spanish",
    "de": "German",
    "fr": "French",
    "pt": "Portuguese",
    "pl": "Polish",
    "tr": "Turkish",
    "zh": "Chinese",
    "hi": "Hindi",
    "ar": "Arabic",
}
Language = Literal["en", "uk", "ru", "es", "de", "fr", "pt", "pl", "tr", "zh", "hi", "ar"]


class AskTutor(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]
    language: Language = (
        "en"  # the language of the answer; the video and its quotes stay as they are
    )


class Citation(BaseModel):
    number: int  # the [n] marker in the answer
    start_seconds: int
    end_seconds: int
    quote: str  # the transcript text the citation points at


class TutorResponse(BaseModel):
    answer: str
    from_source: bool  # true only when at least one citation is backed by the transcript
    citations: list[Citation]
