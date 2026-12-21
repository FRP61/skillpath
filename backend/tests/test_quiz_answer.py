import asyncio

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from tests.helpers import start_session
from tests.test_quiz import default_quiz

MISSING = "00000000-0000-0000-0000-000000000000"
# default_quiz(): correct answers are question 0 -> 1, question 1 -> 2, question 2 (true/false) -> 0


async def open_quiz(api, lesson, gateway):
    gateway(default_quiz())
    return (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]


async def answer(api, quiz_id, question, choice):
    return await api.post(
        f"/quizzes/{quiz_id}/answer", json={"question_index": question, "choice_index": choice}
    )


async def progress(api, tz="UTC"):
    return (await api.get("/me/progress", params={"tz": tz})).json()


async def skill_statuses(engine) -> dict[str, str]:
    query = text("select s.name, us.status from user_skills us join skills s on s.id = us.skill_id")
    async with engine.connect() as connection:
        return {name: status for name, status in (await connection.execute(query)).all()}


async def test_a_correct_answer_earns_10_xp_and_reveals_the_explanation_and_timestamp(
    api, lesson, gateway
):
    quiz_id = await open_quiz(api, lesson, gateway)

    response = await answer(api, quiz_id, 0, 1)

    assert response.status_code == 200
    body = response.json()
    assert (body["correct"], body["correct_index"], body["xp_earned"]) == (True, 1, 10)
    assert body["explanation"] == "Why: What does the kernel do?"
    assert isinstance(body["start_seconds"], int)  # question 0 is based on a real excerpt
    assert body["already_answered"] is False and body["quiz_complete"] is False


async def test_a_wrong_answer_earns_nothing_but_shows_the_right_one(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)

    body = (await answer(api, quiz_id, 1, 0)).json()

    assert (body["correct"], body["correct_index"], body["xp_earned"]) == (False, 2, 0)


async def test_answering_a_question_again_changes_nothing(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)
    first = (await answer(api, quiz_id, 0, 0)).json()  # wrong

    second = (await answer(api, quiz_id, 0, 1)).json()  # the right one, but too late

    assert first["correct"] is False
    assert second["already_answered"] is True and second["xp_earned"] == 0
    assert second["correct"] is False  # the first answer counts
    assert (await progress(api))["xp"] == 0


async def test_two_simultaneous_identical_answers_earn_xp_once(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)

    await asyncio.gather(answer(api, quiz_id, 0, 1), answer(api, quiz_id, 0, 1))

    assert (await progress(api))["xp"] == 10


@pytest.mark.parametrize(("question", "choice"), [(3, 0), (99, 0), (0, 3), (0, 99)])
async def test_answers_outside_the_quiz_are_400(api, lesson, gateway, question, choice):
    quiz_id = await open_quiz(api, lesson, gateway)
    response = await answer(api, quiz_id, question, choice)
    assert (response.status_code, response.json()) == (400, {"detail": "invalid_answer"})
    assert (await progress(api))["xp"] == 0


@pytest.mark.parametrize(("question", "choice"), [(-1, 0), (0, -1)])
async def test_negative_indexes_are_a_validation_error(api, lesson, gateway, question, choice):
    quiz_id = await open_quiz(api, lesson, gateway)
    assert (await answer(api, quiz_id, question, choice)).status_code == 422


async def test_answering_the_quiz_of_another_user_is_404(api, app, lesson, gateway, created_users):
    quiz_id = await open_quiz(api, lesson, gateway)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert (await answer(other, quiz_id, 0, 1)).status_code == 404
    assert (await answer(api, MISSING, 0, 1)).status_code == 404


async def test_answer_and_progress_endpoints_need_a_session(api):
    assert (await answer(api, MISSING, 0, 0)).status_code == 401
    assert (await api.get("/me/progress")).status_code == 401
    assert (await api.post(f"/quizzes/{MISSING}/retry")).status_code == 401


async def test_passing_marks_the_skill_done_pays_50_and_unlocks_the_next_skill(
    api, engine, lesson, gateway
):
    quiz_id = await open_quiz(api, lesson, gateway)
    await answer(api, quiz_id, 0, 1)  # correct
    await answer(api, quiz_id, 1, 2)  # correct
    last = (await answer(api, quiz_id, 2, 1)).json()  # wrong, the quiz is now complete: 2 of 3

    assert last["quiz_complete"] is True and last["passed"] is True
    assert len(last["unlocked_skill_ids"]) == 1
    assert (await progress(api))["xp"] == 10 + 10 + 50
    statuses = await skill_statuses(engine)
    assert statuses["Python"] == "done"
    assert statuses["NumPy"] == "open"  # it only needed Python
    assert statuses["CNNs"] == "locked"  # it also needs NumPy and Math
    assert statuses["Math"] == "open"


async def test_failing_pays_no_bonus_and_keeps_the_skill_open(api, engine, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)
    await answer(api, quiz_id, 0, 0)
    await answer(api, quiz_id, 1, 0)
    last = (await answer(api, quiz_id, 2, 1)).json()

    assert last["quiz_complete"] is True and last["passed"] is False
    assert last["unlocked_skill_ids"] == []
    assert (await progress(api))["xp"] == 0
    assert (await skill_statuses(engine))["Python"] == "open"


async def test_a_failed_quiz_can_be_retried_and_xp_is_never_paid_twice(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)
    await answer(api, quiz_id, 0, 1)  # correct: +10
    await answer(api, quiz_id, 1, 0)  # wrong
    await answer(api, quiz_id, 2, 1)  # wrong: 1 of 3, failed
    assert (await progress(api))["xp"] == 10

    retry = await api.post(f"/quizzes/{quiz_id}/retry")
    assert retry.status_code == 200
    assert all(q["answered"] is False for q in retry.json()["questions"])

    first_again = (await answer(api, quiz_id, 0, 1)).json()  # already paid for this question
    await answer(api, quiz_id, 1, 2)  # correct now: +10
    final = (await answer(api, quiz_id, 2, 0)).json()  # correct: +10

    assert first_again["xp_earned"] == 0
    assert final["passed"] is True
    assert (await progress(api))["xp"] == 10 + 10 + 10 + 50


async def test_retry_is_only_for_a_finished_and_failed_quiz(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)
    unfinished = await api.post(f"/quizzes/{quiz_id}/retry")
    assert (unfinished.status_code, unfinished.json()) == (409, {"detail": "retry_not_allowed"})

    for question, choice in ((0, 1), (1, 2), (2, 0)):
        await answer(api, quiz_id, question, choice)  # all correct: passed
    passed = await api.post(f"/quizzes/{quiz_id}/retry")
    assert passed.status_code == 409


async def test_retry_of_another_users_quiz_is_404(api, app, lesson, gateway, created_users):
    quiz_id = await open_quiz(api, lesson, gateway)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert (await other.post(f"/quizzes/{quiz_id}/retry")).status_code == 404


async def skill_ids(engine) -> dict[str, str]:
    query = text("select name, id::text from skills")
    async with engine.connect() as connection:
        return {name: sid for name, sid in (await connection.execute(query)).all()}


async def pass_quiz(api, gateway_factory_calls, skill_id, video_id):
    """Choose a video, open the quiz and answer everything correctly. Returns the last answer."""
    await api.put(f"/skills/{skill_id}/video", json={"video_id": video_id})
    quiz = (await api.post(f"/skills/{skill_id}/quiz")).json()
    last = None
    for question, choice in ((0, 1), (1, 2), (2, 0)):
        last = (await answer(api, quiz["quiz_id"], question, choice)).json()
    return last


async def test_a_locked_skill_has_no_quiz_until_its_requirements_are_done(
    api, engine, lesson, videos, gateway
):
    gateway(default_quiz(), default_quiz())
    numpy = (await skill_ids(engine))["NumPy"]
    await api.put(f"/skills/{numpy}/video", json={"video_id": videos["T1"]})

    locked = await api.post(f"/skills/{numpy}/quiz")
    assert (locked.status_code, locked.json()) == (409, {"detail": "skill_locked"})

    await pass_quiz(api, None, lesson, videos["T1"])  # Python done: NumPy opens

    assert (await api.post(f"/skills/{numpy}/quiz")).status_code == 200


async def test_a_skill_with_two_requirements_opens_only_after_both_are_done(
    api, engine, lesson, videos, gateway
):
    gateway(*[default_quiz() for _ in range(4)])
    ids = await skill_ids(engine)

    await pass_quiz(api, None, lesson, videos["T1"])  # Python
    math = await pass_quiz(api, None, ids["Math"], videos["T1"])
    assert math["unlocked_skill_ids"] == []  # CNNs needs NumPy too
    assert (await skill_statuses(engine))["CNNs"] == "locked"

    numpy = await pass_quiz(api, None, ids["NumPy"], videos["T1"])

    assert ids["CNNs"] in numpy["unlocked_skill_ids"]
    assert (await skill_statuses(engine))["CNNs"] == "open"


async def test_retrying_and_switching_video_cannot_pay_the_same_question_twice(
    api, engine, lesson, videos, gateway
):
    gateway(default_quiz(), default_quiz())
    first = (await api.post(f"/skills/{lesson}/quiz")).json()
    await answer(api, first["quiz_id"], 0, 1)  # correct: +10
    await answer(api, first["quiz_id"], 1, 0)  # wrong
    await answer(api, first["quiz_id"], 2, 1)  # wrong: failed
    await api.post(f"/quizzes/{first['quiz_id']}/retry")
    await api.put(f"/skills/{lesson}/video", json={"video_id": videos["T2"]})
    second = (await api.post(f"/skills/{lesson}/quiz")).json()
    assert second["quiz_id"] != first["quiz_id"]  # a new quiz for the new video

    again = (await answer(api, second["quiz_id"], 0, 1)).json()  # correct again

    assert again["xp_earned"] == 0
    assert (await progress(api))["xp"] == 10
    assert (await answer(api, first["quiz_id"], 0, 1)).status_code == 404  # the old quiz is gone


async def test_the_last_two_answers_arriving_together_still_finish_the_quiz(
    api, engine, lesson, gateway
):
    quiz_id = await open_quiz(api, lesson, gateway)
    await answer(api, quiz_id, 0, 1)

    results = await asyncio.gather(answer(api, quiz_id, 1, 2), answer(api, quiz_id, 2, 0))

    assert sorted(r.status_code for r in results) == [200, 200]
    assert (await skill_statuses(engine))["Python"] == "done"
    assert (await progress(api))["xp"] == 10 + 10 + 10 + 50
