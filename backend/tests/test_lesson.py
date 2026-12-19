from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.ai.outputs import VideoChoice, VideoPick
from tests.helpers import skill_id_of, start_session

MISSING = "00000000-0000-0000-0000-000000000000"


def choice(*numbers: int) -> VideoChoice:
    return VideoChoice(ranked=[VideoPick(number=n) for n in numbers])


async def test_lesson_returns_chosen_video_and_transcript_flag(api, videos, gateway, created_users):
    fake = gateway(choice(1))
    skill_id = await skill_id_of(api, created_users)
    await api.post(f"/skills/{skill_id}/videos/suggest")
    calls_before = len(fake.calls)

    response = await api.get(f"/skills/{skill_id}/lesson")

    assert len(fake.calls) == calls_before  # a lesson is served from the database, no AI call

    assert response.status_code == 200
    body = response.json()
    assert body["skill_id"] == skill_id
    assert (body["skill_name"], body["skill_status"]) == ("Python", "open")
    assert body["chosen_by"] == "ai"
    video = body["video"]
    assert video["id"] == videos["T1"] and video["has_transcript"] is True
    assert (video["licence"], video["source_name"]) == ("CC BY 4.0", "Test Course")


async def test_lesson_shows_a_video_without_transcript_and_a_users_own_choice(
    api, videos, gateway, created_users
):
    gateway()
    skill_id = await skill_id_of(api, created_users)
    await api.put(f"/skills/{skill_id}/video", json={"video_id": videos["T3"]})

    body = (await api.get(f"/skills/{skill_id}/lesson")).json()

    assert body["chosen_by"] == "user"
    assert body["video"]["id"] == videos["T3"] and body["video"]["has_transcript"] is False


async def test_lesson_without_chosen_video_is_409(api, videos, gateway, created_users):
    gateway()
    skill_id = await skill_id_of(api, created_users)

    response = await api.get(f"/skills/{skill_id}/lesson")

    assert response.status_code == 409
    assert response.json() == {"detail": "no_video_chosen"}


async def test_lesson_whose_video_became_unavailable_is_409(
    api, engine, videos, gateway, created_users
):
    gateway()
    skill_id = await skill_id_of(api, created_users)
    await api.put(f"/skills/{skill_id}/video", json={"video_id": videos["T1"]})
    async with engine.begin() as connection:
        await connection.execute(
            text("update videos set embeddable = false where id = :id"), {"id": videos["T1"]}
        )

    response = await api.get(f"/skills/{skill_id}/lesson")

    assert response.status_code == 409
    assert response.json() == {"detail": "no_video_chosen"}


async def test_lesson_of_other_user_is_404(api, app, videos, gateway, created_users):
    gateway()
    skill_id = await skill_id_of(api, created_users)
    await api.put(f"/skills/{skill_id}/video", json={"video_id": videos["T1"]})

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert (await other.get(f"/skills/{skill_id}/lesson")).status_code == 404

    assert (await api.get(f"/skills/{MISSING}/lesson")).status_code == 404


async def test_lesson_requires_a_session(api, gateway):
    gateway()
    assert (await api.get(f"/skills/{MISSING}/lesson")).status_code == 401
