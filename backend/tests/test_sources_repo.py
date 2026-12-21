import pytest
from sqlalchemy import delete, select, text
from sqlalchemy.exc import IntegrityError

from app.models.skill import Skill, SkillVideo
from app.models.video import Video
from app.repositories.goals import GoalsRepo, NewSkill
from app.repositories.sources import SegmentIn, SkillVideosRepo, SourcesRepo, VideosRepo
from app.repositories.users import UsersRepo


async def make_source(session, key="mit-ocw"):
    return await SourcesRepo(session).upsert(
        key=key, name="MIT OCW", licence="CC BY-NC-SA 4.0", url="https://ocw.mit.edu"
    )


async def make_video(session, source, youtube_id="abc123"):
    return await VideosRepo(session).upsert(
        source_id=source.id,
        youtube_id=youtube_id,
        title="Intro to CV",
        duration_seconds=600,
        embeddable=True,
    )


async def test_upsert_source_is_idempotent(session):
    repo = SourcesRepo(session)
    first = await make_source(session)
    again = await repo.upsert(
        key="mit-ocw",
        name="MIT OpenCourseWare",
        licence="CC BY-NC-SA 4.0",
        url="https://ocw.mit.edu",
    )

    assert again.id == first.id
    assert again.name == "MIT OpenCourseWare"
    assert len(await repo.list_all()) == 1


async def test_upsert_video_updates_existing_youtube_id(session):
    source = await make_source(session)
    first = await make_video(session, source)
    again = await VideosRepo(session).upsert(
        source_id=source.id,
        youtube_id="abc123",
        title="New title",
        duration_seconds=700,
        embeddable=False,
    )

    assert again.id == first.id
    assert (again.title, again.duration_seconds, again.embeddable) == ("New title", 700, False)


async def test_transcript_segments_are_returned_in_order_and_replaced_on_reload(session):
    video = await make_video(session, await make_source(session))
    repo = VideosRepo(session)

    await repo.replace_transcript(
        video.id, [SegmentIn(10.0, 20.0, "second"), SegmentIn(0.0, 10.0, "first")]
    )
    assert [s.text for s in await repo.get_transcript(video.id)] == ["first", "second"]

    await repo.replace_transcript(video.id, [SegmentIn(0.0, 5.0, "only")])
    assert [s.text for s in await repo.get_transcript(video.id)] == ["only"]
    assert await repo.has_transcript(video.id)

    await repo.replace_transcript(video.id, [])
    assert not await repo.has_transcript(video.id)


async def test_skill_video_is_unique_per_skill_and_cascades(session):
    user = await UsersRepo(session).create()
    goal = await GoalsRepo(session).create(user.id, "Computer Vision Engineer", "beginner")
    await GoalsRepo(session).add_roadmap(goal.id, [NewSkill("Python", "Basics", [])])
    skill_id = (await GoalsRepo(session).get_roadmap(goal.id, user.id))[0].id
    source = await make_source(session)
    first, second = await make_video(session, source), await make_video(session, source, "def456")

    repo = SkillVideosRepo(session)
    await repo.choose(skill_id, first.id, "ai")
    await repo.choose(skill_id, second.id, "user")  # replaces, does not add a second row

    chosen = await repo.get(skill_id)
    assert (chosen.video_id, chosen.chosen_by) == (second.id, "user")
    rows = (await session.execute(select(SkillVideo).where(SkillVideo.skill_id == skill_id))).all()
    assert len(rows) == 1

    with pytest.raises(IntegrityError):
        async with session.begin_nested():
            await repo.choose(skill_id, second.id, "robot")  # only 'ai' or 'user'


async def make_skill(session):
    user = await UsersRepo(session).create()
    goal = await GoalsRepo(session).create(user.id, "Computer Vision Engineer", "beginner")
    await GoalsRepo(session).add_roadmap(goal.id, [NewSkill("Python", "Basics", [])])
    return (await GoalsRepo(session).get_roadmap(goal.id, user.id))[0].id


async def count(session, table: str) -> int:
    return (await session.execute(text(f"select count(*) from {table}"))).scalar_one()


async def test_deleting_a_video_or_a_skill_removes_what_hangs_on_it(session):
    skill_id = await make_skill(session)
    video = await make_video(session, await make_source(session))
    await VideosRepo(session).replace_transcript(video.id, [SegmentIn(0, 5, "hi")])
    await SkillVideosRepo(session).choose(skill_id, video.id, "ai")

    await session.execute(delete(Skill).where(Skill.id == skill_id))
    assert await count(session, "skill_videos") == 0

    skill_id = await make_skill(session)
    await SkillVideosRepo(session).choose(skill_id, video.id, "ai")
    await session.execute(delete(Video).where(Video.id == video.id))
    assert await count(session, "skill_videos") == 0
    assert await count(session, "transcript_segments") == 0


async def test_choose_refreshes_a_skill_video_already_loaded_in_the_session(session):
    skill_id = await make_skill(session)
    source = await make_source(session)
    first, second = await make_video(session, source), await make_video(session, source, "def456")
    repo = SkillVideosRepo(session)
    await repo.choose(skill_id, first.id, "ai")
    assert (await repo.get(skill_id)).video_id == first.id  # now loaded in the session

    await repo.choose(skill_id, second.id, "user")

    assert (await repo.get(skill_id)).video_id == second.id


async def test_seeded_video_has_no_youtube_check_until_it_is_marked_checked(session):
    repo = VideosRepo(session)
    video = await make_video(session, await make_source(session))
    assert video.checked_at is None

    await repo.mark_checked(video.id)
    assert (await repo.get(video.id)).checked_at is not None

    again = await make_video(session, await make_source(session))  # a re-upsert keeps the check
    assert again.checked_at is not None


async def test_upsert_source_without_a_playlist_keeps_the_stored_playlist(session):
    repo = SourcesRepo(session)
    await repo.upsert(key="s", name="S", licence="L", url="u", youtube_playlist_id="PL123")
    again = await repo.upsert(key="s", name="S2", licence="L", url="u")

    assert again.name == "S2"
    assert again.youtube_playlist_id == "PL123"
