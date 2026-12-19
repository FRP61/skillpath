from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    # No defaults: the app refuses to start when a setting is missing.
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env", extra="ignore"
    )

    database_url: str
    cors_origins: Annotated[list[str], NoDecode]
    session_secret: Annotated[str, Field(min_length=16)]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        # CORS_ORIGINS is a comma-separated string in the environment.
        if isinstance(value, str):
            value = [part.strip().rstrip("/") for part in value.split(",") if part.strip()]
        # A wildcard with credentials would let any site use the session cookie.
        if not value or "*" in value:
            raise ValueError("CORS_ORIGINS must list explicit origins, not be empty or '*'")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
