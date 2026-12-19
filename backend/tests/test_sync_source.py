from datetime import timedelta

from sqlalchemy import event, func, text, update

from app.models.video import Video
from app.repositories.sources import SourcesRepo, VideosRepo
from app.services.sync import sync_source
from app.sources.youtube import VideoInfo

A, B = "aaaaaaaaaaa", "bbbbbbbbbbb"


class FakeYouTube:
    def __init__(self, *videos: VideoInfo):
        self.videos = list(videos)
        self.calls = 0

    async def playlist_videos(self, playlist_id: str) -> list[VideoInfo]:
        self.calls += 1
        return self.videos


async def make_source(session, playlist="PL1"):
    return await SourcesRepo(session).upsert(
        key="s", name="S", licence="CC BY", url="https://x", youtube_playlist_id=playlist
    )


async def rows(session):
    result = await session.execute(
        text("select youtube_id, embeddable, checked_at from videos order by youtube_id")
    )
    return {r.youtube_id: r for r in result}


async def test_sync_saves_videos_and_marks_them_checked(session):
    source = await make_source(session)
    api = FakeYouTube(VideoInfo(A, "One", 600, True), VideoInfo(B, "Two", 60, False))

    report = await sync_source(session, api, source)

    saved = await rows(session)
    assert report.synced and api.calls == 1
    assert saved[A].embeddable and not saved[B].embeddable
    assert saved[A].checked_at is not None


async def test_fresh_cache_skips_the_api_call(session):
    source = await make_source(session)
    api = FakeYouTube(VideoInfo(A, "One", 600, True))
    await sync_source(session, api, source)

    report = await sync_source(session, api, source)

    assert not report.synced and api.calls == 1


async def test_stale_cache_calls_the_api_again(session):
    source = await make_source(session)
    api = FakeYouTube(VideoInfo(A, "One", 600, True))
    await sync_source(session, api, source)
    await session.execute(update(Video).values(checked_at=func.now() - timedelta(days=2)))

    report = await sync_source(session, api, source)

    assert report.synced and api.calls == 2


async def test_video_that_disappeared_is_kept_but_marked_not_embeddable(session):
    source = await make_source(session)
    await sync_source(session, FakeYouTube(VideoInfo(A, "One", 600, True)), source)
    await session.execute(update(Video).values(checked_at=func.now() - timedelta(days=2)))

    await sync_source(session, FakeYouTube(), source)  # the playlist no longer returns A

    saved = await rows(session)
    assert A in saved and saved[A].embeddable is False


async def test_source_without_a_playlist_is_not_synced(session):
    source = await make_source(session, playlist=None)
    api = FakeYouTube()

    report = await sync_source(session, api, source)

    assert not report.synced and api.calls == 0
    assert await VideosRepo(session).count_for_source(source.id) == 0


async def test_video_that_reappears_in_the_playlist_is_embeddable_again(session):
    source = await make_source(session)
    await sync_source(session, FakeYouTube(VideoInfo(A, "One", 600, True)), source)
    await session.execute(update(Video).values(checked_at=func.now() - timedelta(days=2)))
    await sync_source(session, FakeYouTube(), source)
    await session.execute(update(Video).values(checked_at=func.now() - timedelta(days=2)))

    await sync_source(session, FakeYouTube(VideoInfo(A, "One", 600, True)), source)

    assert (await rows(session))[A].embeddable is True


async def test_a_video_shared_by_two_sources_stays_with_the_first_one(session):
    repo = SourcesRepo(session)
    first = await repo.upsert(key="a", name="A", licence="L", url="u", youtube_playlist_id="PL1")
    second = await repo.upsert(key="b", name="B", licence="L", url="u", youtube_playlist_id="PL2")
    await sync_source(session, FakeYouTube(VideoInfo(A, "One", 600, True)), first)

    await sync_source(session, FakeYouTube(VideoInfo(A, "One", 600, True)), second)

    owner = (await session.execute(text("select source_id from videos"))).scalar_one()
    assert owner == first.id


async def test_sync_uses_a_constant_number_of_writes_per_video(session, engine):
    source = await make_source(session)
    api = FakeYouTube(*[VideoInfo(f"{i:011d}", "T", 60, True) for i in range(30)])
    statements: list[str] = []

    def record(connection, cursor, statement, *rest):
        statements.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", record)
    try:
        await sync_source(session, api, source)
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record)

    updates = [s for s in statements if s.lstrip().upper().startswith("UPDATE")]
    assert len(updates) <= 2  # not one per video
