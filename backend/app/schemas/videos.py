from uuid import UUID

from pydantic import BaseModel


class VideoDTO(BaseModel):
    id: UUID
    youtube_id: str
    title: str
    duration_seconds: int
    source_name: str
    source_url: str
    licence: str
    has_transcript: bool
    reason: str = ""  # why the AI ranked it; empty in the fallback list and in a lesson


class SuggestionsResponse(BaseModel):
    skill_id: UUID
    videos: list[VideoDTO]
    chosen_video_id: UUID


class ChooseVideo(BaseModel):
    video_id: UUID


class ChosenVideo(BaseModel):
    skill_id: UUID
    video_id: UUID
