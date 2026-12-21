import json

import pytest
from pydantic import ValidationError
from sqlalchemy import text

from app.repositories.sources import SourcesRepo, VideosRepo
from app.seed import MAX_TRANSCRIPT_BYTES, load_seed

SOURCE = {
    "key": "mit-ocw",
    "name": "MIT OpenCourseWare",
    "licence": "CC BY-NC-SA 4.0",
    "url": "https://ocw.mit.edu",
}
VIDEO = {
    "source": "mit-ocw",
    "youtube_id": "abc12345678",
    "title": "Intro to CV",
    "duration_seconds": 600,
}
VTT = "WEBVTT\n\n00:00:00.000 --> 00:00:10.000\nHello\n\n00:00:10.000 --> 00:00:20.000\nworld\n"


def write_seed(tmp_path, sources=(SOURCE,), videos=(VIDEO,), transcripts=None):
    (tmp_path / "sources.json").write_text(
        json.dumps({"sources": list(sources), "videos": list(videos)})
    )
    (tmp_path / "transcripts").mkdir(exist_ok=True)
    for youtube_id, content in (transcripts or {}).items():
        data = content if isinstance(content, bytes) else content.encode()
        name = youtube_id if "." in youtube_id else f"{youtube_id}.vtt"
        (tmp_path / "transcripts" / name).write_bytes(data)
    return tmp_path


async def test_seed_loads_sources_videos_and_transcripts(session, tmp_path):
    write_seed(tmp_path, transcripts={"abc12345678": VTT})

    report = await load_seed(session, tmp_path)

    assert (report.sources, report.videos, report.transcripts) == (1, 1, 1)
    [source] = await SourcesRepo(session).list_all()
    assert source.licence == "CC BY-NC-SA 4.0"
    videos = VideosRepo(session)
    video = await videos.upsert(
        source_id=source.id,
        youtube_id="abc12345678",
        title="Intro to CV",
        duration_seconds=600,
        embeddable=True,
    )
    assert [s.text for s in await videos.get_transcript(video.id)] == ["Hello world"]


async def test_seed_is_idempotent(session, tmp_path):
    write_seed(tmp_path, transcripts={"abc12345678": VTT})

    await load_seed(session, tmp_path)
    await load_seed(session, tmp_path)

    assert len(await SourcesRepo(session).list_all()) == 1
    assert (await session.execute(text("select count(*) from videos"))).scalar_one() == 1
    assert (
        await session.execute(text("select count(*) from transcript_segments"))
    ).scalar_one() == 1


async def test_seed_rejects_a_video_without_a_source(session, tmp_path):
    write_seed(tmp_path, videos=[{**VIDEO, "source": "unknown"}])
    with pytest.raises(ValidationError, match="unknown source"):
        await load_seed(session, tmp_path)


async def test_seed_rejects_duplicate_youtube_ids_and_duplicate_source_keys(session, tmp_path):
    write_seed(tmp_path, videos=[VIDEO, VIDEO])
    with pytest.raises(ValidationError, match="duplicate"):
        await load_seed(session, tmp_path)
    write_seed(tmp_path, sources=[SOURCE, SOURCE])
    with pytest.raises(ValidationError, match="duplicate"):
        await load_seed(session, tmp_path)


async def test_missing_transcript_file_loads_the_video_without_segments(session, tmp_path):
    write_seed(tmp_path)

    report = await load_seed(session, tmp_path)

    assert (report.videos, report.transcripts) == (1, 0)


async def test_oversized_transcript_is_rejected(session, tmp_path):
    write_seed(tmp_path, transcripts={"abc12345678": b"x" * (MAX_TRANSCRIPT_BYTES + 1)})
    with pytest.raises(ValueError, match="too large"):
        await load_seed(session, tmp_path)


async def test_invalid_utf8_in_a_transcript_does_not_crash(session, tmp_path):
    bad = VTT.replace("Hello", "Caf").encode() + b"\xff\xfe"
    write_seed(tmp_path, transcripts={"abc12345678": bad})

    report = await load_seed(session, tmp_path)

    assert report.transcripts == 1
    texts = (await session.execute(text("select text from transcript_segments"))).scalars().all()
    assert "Caf" in texts[0]


@pytest.mark.parametrize(
    "youtube_id", ["../../etc/x", "/abs/path", "short", "has space!!", "a" * 33]
)
async def test_seed_rejects_youtube_ids_that_are_not_real_ids(session, tmp_path, youtube_id):
    write_seed(tmp_path, videos=[{**VIDEO, "youtube_id": youtube_id}])
    with pytest.raises(ValidationError):
        await load_seed(session, tmp_path)


@pytest.mark.parametrize(
    "change",
    [{"duration_seconds": -5}, {"duration_seconds": 0}, {"licence": ""}, {"url": ""}],
)
async def test_seed_rejects_empty_licence_url_or_bad_duration(session, tmp_path, change):
    source = {**SOURCE, **{k: v for k, v in change.items() if k in SOURCE}}
    video = {**VIDEO, **{k: v for k, v in change.items() if k in VIDEO}}
    write_seed(tmp_path, sources=[source], videos=[video])
    with pytest.raises(ValidationError):
        await load_seed(session, tmp_path)


async def test_reseeding_does_not_make_an_unavailable_video_embeddable_again(session, tmp_path):
    write_seed(tmp_path)
    await load_seed(session, tmp_path)
    await session.execute(text("update videos set embeddable = false, checked_at = now()"))

    await load_seed(session, tmp_path)

    row = (await session.execute(text("select embeddable, checked_at from videos"))).one()
    assert row.embeddable is False and row.checked_at is not None


async def put_video(session, youtube_id="zzzzzzzzzzz"):
    source = await SourcesRepo(session).upsert(key="s", name="S", licence="L", url="u")
    return await VideosRepo(session).upsert(
        source_id=source.id, youtube_id=youtube_id, title="T", duration_seconds=60, embeddable=True
    )


SRT = (
    "1\n00:00:00,000 --> 00:00:10,000\nHello there\n\n"
    "2\n00:00:10,000 --> 00:00:20,000\nsecond cue\n"
)


async def test_transcripts_of_videos_already_in_the_database_are_attached(session, tmp_path):
    from app.seed import load_transcripts

    video = await put_video(session)  # e.g. found by a playlist sync, not listed in sources.json
    write_seed(tmp_path, sources=[], videos=[], transcripts={video.youtube_id + ".srt": SRT})
    (tmp_path / "transcripts" / f"{video.youtube_id}.srt").write_text(SRT)

    assert await load_transcripts(session, tmp_path) == 1
    texts = [s.text for s in await VideosRepo(session).get_transcript(video.id)]
    assert texts == ["Hello there second cue"]


async def test_vtt_and_srt_are_both_accepted_and_other_files_are_ignored(session, tmp_path):
    from app.seed import load_transcripts

    await put_video(session, "aaaaaaaaaaa")
    await put_video(session, "bbbbbbbbbbb")
    folder = tmp_path / "transcripts"
    folder.mkdir()
    (folder / "aaaaaaaaaaa.srt").write_text(SRT)
    (folder / "bbbbbbbbbbb.vtt").write_text(VTT)
    (folder / "notes.txt").write_text("ignored")
    (folder / "aaaaaaaaaaa.txt").write_text("plain text transcript, no times")

    assert await load_transcripts(session, tmp_path) == 2


async def test_transcript_files_with_odd_names_or_unknown_videos_are_ignored(session, tmp_path):
    from app.seed import load_transcripts

    await put_video(session)
    folder = tmp_path / "transcripts"
    folder.mkdir()
    (folder / "ccccccccccc.srt").write_text(SRT)  # no such video
    (folder / "lecture0.srt").write_text(SRT)  # not an 11-character id
    (folder / "..hidden.vtt").write_text(VTT)

    assert await load_transcripts(session, tmp_path) == 0


async def test_load_transcripts_without_a_folder_is_a_noop(session, tmp_path):
    from app.seed import load_transcripts

    assert await load_transcripts(session, tmp_path) == 0
