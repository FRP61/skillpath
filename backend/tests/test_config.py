import pytest
from pydantic import ValidationError

from app.config import Settings

BASE = {"database_url": "postgresql+asyncpg://u:p@h/db", "session_secret": "a" * 32}


def make(cors_origins: str) -> Settings:
    return Settings(_env_file=None, cors_origins=cors_origins, **BASE)


def test_cors_origins_are_split_trimmed_and_stripped_of_trailing_slash():
    settings = make(" http://a.test/ , http://b.test ")
    assert settings.cors_origins == ["http://a.test", "http://b.test"]


@pytest.mark.parametrize("value", ["", ",", "*", "http://a.test,*"])
def test_cors_origins_rejects_empty_and_wildcard(value: str):
    with pytest.raises(ValidationError):
        make(value)


def test_missing_setting_refuses_to_start(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("SESSION_SECRET")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


@pytest.mark.parametrize("secret", ["", "short"])
def test_session_secret_must_be_at_least_16_characters(secret: str):
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            cors_origins="http://a.test",
            database_url=BASE["database_url"],
            session_secret=secret,
        )
