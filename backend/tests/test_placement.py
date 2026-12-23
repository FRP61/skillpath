import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import text

from app.ai.outputs import PlacementOutput
from app.report import collect
from app.services.placement import _exact_model
from tests.helpers import skill_id_of, start_session
from tests.test_quiz_answer import skill_statuses

SKILLS = 5  # the test roadmap: Python, Math, NumPy (needs Python), OpenCV, CNNs (NumPy, Math)


def quiz(skills: int = SKILLS) -> PlacementOutput:
    """Two questions per skill; the right choice is always 0."""
    return PlacementOutput.model_validate(
        {
            "questions": [
                {
                    "skill": s,
                    "prompt": f"Skill {s} question {n}",
                    "correct": "1 right",
                    "wrong": ["2 wrong", "3 also wrong"],
                }
                for s in range(1, skills + 1)
                for n in (1, 2)
            ]
        }
    )


async def start(api, created_users, gateway):
    fake = gateway(quiz())
    await skill_id_of(api, created_users)
    goal_id = (
        await api.post("/goals", json={"text": "Computer Vision Engineer", "level": "beginner"})
    ).json()["goal_id"]
    return fake, goal_id, await api.post(f"/goals/{goal_id}/placement")


def choices(*known_skills: int) -> list[int]:
    return [0 if s in known_skills else 1 for s in range(1, SKILLS + 1) for _ in (1, 2)]


async def send(api, placement_id, answers):
    return await api.post(f"/placements/{placement_id}/submit", json={"answers": answers})


async def test_the_test_is_made_once_and_hides_the_answers(api, gateway, created_users):
    fake, goal_id, first = await start(api, created_users, gateway)

    second = await api.post(f"/goals/{goal_id}/placement")

    body = first.json()
    assert first.status_code == 200 and second.json() == body
    assert len(body["questions"]) == 10 and body["submitted"] is False
    assert [q["skill_name"] for q in body["questions"][:4]] == ["Python"] * 2 + ["Math"] * 2
    assert "correct_index" not in first.text
    assert len([c for c in fake.calls if c["task"] == "placement"]) == 1


async def test_the_server_mixes_the_options(api, gateway, created_users, monkeypatch):
    monkeypatch.setattr("app.ai.outputs.shuffle", list.reverse)
    _, _, made = await start(api, created_users, gateway)

    body = (await send(api, made.json()["placement_id"], [2] * 10)).json()

    assert made.json()["questions"][0]["options"] == ["3 also wrong", "2 wrong", "1 right"]
    assert len(body["skipped_skill_ids"]) == SKILLS


async def test_known_skills_are_skipped_in_prerequisite_order(api, engine, gateway, created_users):
    _, _, made = await start(api, created_users, gateway)

    # Python and NumPy known; CNNs "known" too, but Math (which it needs) is not.
    body = (await send(api, made.json()["placement_id"], choices(1, 3, 5))).json()

    statuses = await skill_statuses(engine)
    assert statuses == {
        "Python": "done",
        "Math": "open",
        "NumPy": "done",
        "OpenCV": "open",
        "CNNs": "locked",
    }
    assert len(body["skipped_skill_ids"]) == 2
    assert (await api.get("/me/progress")).json()["xp"] == 0
    async with engine.connect() as connection:
        counts = await collect(connection)
    assert (counts["skills_passed"], counts["skills_skipped"]) == (0, 2)


async def test_a_skill_with_two_requirements_is_skipped_after_both_are(
    api, engine, gateway, created_users
):
    _, _, made = await start(api, created_users, gateway)

    body = (await send(api, made.json()["placement_id"], choices(1, 2, 3, 5))).json()

    assert (await skill_statuses(engine))["CNNs"] == "done"
    assert len(body["skipped_skill_ids"]) == 4
    assert len(body["unlocked_skill_ids"]) == 1  # OpenCV: opened, and not part of the skip


async def test_one_wrong_answer_keeps_the_skill(api, engine, gateway, created_users):
    _, _, made = await start(api, created_users, gateway)
    answers = choices(1)
    answers[1] = 2

    body = (await send(api, made.json()["placement_id"], answers)).json()

    assert body["skipped_skill_ids"] == []
    assert (await skill_statuses(engine))["Python"] == "open"


async def test_answers_must_match_and_are_taken_once(api, gateway, created_users):
    _, goal_id, made = await start(api, created_users, gateway)
    placement_id = made.json()["placement_id"]

    for bad in ([0] * 9, [0] * 11, [3] * 10, [-1] * 10):
        response = await send(api, placement_id, bad)
        assert (response.status_code, response.json()) == (400, {"detail": "invalid_answer"})
    assert (await send(api, placement_id, choices(1))).status_code == 200
    again = await send(api, placement_id, choices(1, 2))

    assert (again.status_code, again.json()) == (409, {"detail": "already_submitted"})
    assert (await api.post(f"/goals/{goal_id}/placement")).json()["submitted"] is True


async def test_placement_is_only_for_the_owner(api, app, engine, gateway, created_users):
    _, goal_id, made = await start(api, created_users, gateway)
    placement_id = made.json()["placement_id"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        assert (await other.post(f"/goals/{goal_id}/placement")).status_code == 401
        await start_session(other, created_users)
        assert (await other.post(f"/goals/{goal_id}/placement")).status_code == 404
        assert (await send(other, placement_id, choices(1))).status_code == 404


async def test_a_goal_with_every_skill_done_has_nothing_to_place(
    api, engine, gateway, created_users
):
    gateway()
    await skill_id_of(api, created_users)
    async with engine.begin() as connection:
        await connection.execute(text("update user_skills set status = 'done'"))
        goal_id = (await connection.execute(text("select id::text from goals"))).scalar_one()

    response = await api.post(f"/goals/{goal_id}/placement")

    assert (response.status_code, response.json()) == (409, {"detail": "nothing_to_place"})


def test_the_model_must_write_two_questions_for_every_skill():
    model = _exact_model(2)
    assert model.model_validate(quiz(2).model_dump())
    for wrong in (quiz(1), quiz(3)):
        with pytest.raises(ValidationError):
            model.model_validate(wrong.model_dump())
