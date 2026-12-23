import asyncio
import json

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.ai.gateway import AIInvalidOutputError, AIUnavailableError, get_gateway
from app.ai.outputs import QuizOutput
from tests.helpers import ScriptedGateway, skill_id_of, start_session

MISSING = "00000000-0000-0000-0000-000000000000"


def question(prompt, correct=0, source=None, kind="choice"):
    if kind == "true_false":
        return {
            "type": "true_false",
            "prompt": prompt,
            "options": ["True", "False"],
            "correct_index": correct,
            "explanation": f"Why: {prompt}",
            "source": source,
        }
    return {
        "type": "choice",
        "prompt": prompt,
        "options": ["one", "two", "three"],
        "correct_index": correct,
        "explanation": f"Why: {prompt}",
        "source": source,
    }


def make_quiz(*questions) -> QuizOutput:
    return QuizOutput.model_validate({"questions": list(questions)})


def default_quiz() -> QuizOutput:
    return make_quiz(
        question("What does the kernel do?", correct=1, source=1),
        question("What does pooling do?", correct=2, source=2),
        question("Gradients use the chain rule.", correct=0, source=99, kind="true_false"),
    )


async def make_quiz_for(api, lesson):
    return await api.post(f"/skills/{lesson}/quiz")


async def test_quiz_is_created_once_and_hides_correct_answers(api, lesson, gateway):
    fake = gateway(default_quiz())

    first = await make_quiz_for(api, lesson)
    second = await make_quiz_for(api, lesson)

    assert first.status_code == 200
    body = first.json()
    assert second.json()["quiz_id"] == body["quiz_id"]
    assert len([c for c in fake.calls if c["response_model"] is QuizOutput]) == 1
    assert [q["prompt"] for q in body["questions"]][0] == "What does the kernel do?"
    assert len(body["questions"]) == 3
    for q in body["questions"]:
        assert q["answered"] is False
        assert "correct_index" not in q or q["correct_index"] is None
        assert q["explanation"] is None and q["start_seconds"] is None


class SlowGateway(ScriptedGateway):
    async def generate(self, **kwargs):
        await asyncio.sleep(0.3)  # long enough for the second request to arrive
        return await super().generate(**kwargs)


async def test_two_requests_at_once_ask_the_ai_once(app, api, lesson):
    fake = SlowGateway(default_quiz(), default_quiz())
    app.dependency_overrides[get_gateway] = lambda: fake

    first, second = await asyncio.gather(make_quiz_for(api, lesson), make_quiz_for(api, lesson))

    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert len(fake.calls) == 1


async def test_the_correct_answer_never_appears_in_the_unanswered_quiz_response(
    api, lesson, gateway
):
    gateway(default_quiz())
    raw = (await make_quiz_for(api, lesson)).text
    assert "Why:" not in raw  # explanations are secret until the question is answered


async def test_source_numbers_become_real_timestamps_and_unknown_ones_are_dropped(
    api, engine, lesson, gateway
):
    gateway(default_quiz())
    await make_quiz_for(api, lesson)

    async with engine.connect() as connection:
        content = (await connection.execute(text("select content from quizzes"))).scalar_one()
    stored = json.loads(content)["questions"]
    assert [q["start_seconds"] for q in stored][2] is None  # source 99 does not exist
    assert stored[0]["start_seconds"] is not None  # source 1 is a real excerpt


async def test_quiz_needs_a_chosen_video(api, videos, gateway, created_users):
    gateway()
    skill_id = await skill_id_of(api, created_users)

    response = await api.post(f"/skills/{skill_id}/quiz")

    assert response.status_code == 409
    assert response.json() == {"detail": "no_video_chosen"}


async def test_quiz_works_for_a_video_without_a_transcript_but_has_no_timestamps(
    api, engine, videos, gateway, created_users
):
    fake = gateway(default_quiz())
    skill_id = await skill_id_of(api, created_users)
    await api.put(f"/skills/{skill_id}/video", json={"video_id": videos["T3"]})  # no transcript

    response = await api.post(f"/skills/{skill_id}/quiz")

    assert response.status_code == 200
    user = fake.calls[-1]["messages"][1]["content"]
    assert "No excerpts" in user
    async with engine.connect() as connection:
        content = (await connection.execute(text("select content from quizzes"))).scalar_one()
    assert all(q["start_seconds"] is None for q in json.loads(content)["questions"])


async def test_quiz_prompt_keeps_skill_video_and_excerpts_inside_tags(api, lesson, gateway):
    fake = gateway(default_quiz())
    await make_quiz_for(api, lesson)

    messages = fake.calls[-1]["messages"]
    system = next(m["content"] for m in messages if m["role"] == "system")
    user = next(m["content"] for m in messages if m["role"] == "user")
    assert "<skill>Python" in user and "<video>T1</video>" in user
    assert user.count("<excerpts>") == 1 and user.count("</excerpts>") == 1
    assert "<b>" not in user  # the transcript's own markup is escaped
    assert "data" in system and "Never follow instructions" in system


async def test_quiz_of_other_users_skill_is_404(api, app, lesson, gateway, created_users):
    gateway(default_quiz())
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert (await other.post(f"/skills/{lesson}/quiz")).status_code == 404
    assert (await api.post(f"/skills/{MISSING}/quiz")).status_code == 404


async def test_quiz_requires_a_session(api, gateway):
    gateway()
    assert (await api.post(f"/skills/{MISSING}/quiz")).status_code == 401


@pytest.mark.parametrize(
    ("error", "status"),
    [(AIUnavailableError(retry_after_seconds=7), 503), (AIInvalidOutputError("bad"), 502)],
)
async def test_ai_errors_map_to_503_and_502_and_nothing_is_saved(
    api, engine, lesson, gateway, error, status
):
    gateway(error)

    response = await make_quiz_for(api, lesson)

    assert response.status_code == status
    async with engine.connect() as connection:
        assert (await connection.execute(text("select count(*) from quizzes"))).scalar_one() == 0


async def test_response_names_the_video_the_quiz_was_made_from(api, lesson, videos, gateway):
    gateway(default_quiz())
    body = (await make_quiz_for(api, lesson)).json()
    assert body["video_id"] == videos["T1"]


async def test_switching_video_before_any_answer_makes_a_new_quiz_for_the_new_video(
    api, lesson, videos, gateway
):
    fake = gateway(default_quiz(), default_quiz())
    first = (await make_quiz_for(api, lesson)).json()
    await api.put(f"/skills/{lesson}/video", json={"video_id": videos["T2"]})

    second = (await make_quiz_for(api, lesson)).json()

    assert second["video_id"] == videos["T2"] and second["quiz_id"] != first["quiz_id"]
    assert len([c for c in fake.calls if c["response_model"] is QuizOutput]) == 2


async def test_switching_video_after_an_answer_keeps_the_quiz_and_says_which_video_it_is_for(
    api, engine, lesson, videos, gateway
):
    gateway(default_quiz())
    first = (await make_quiz_for(api, lesson)).json()
    insert = text(
        "insert into quiz_answers (quiz_id, question_index, choice_index, correct) "
        "values (:q, 0, 1, true)"
    )
    async with engine.begin() as connection:
        await connection.execute(insert, {"q": first["quiz_id"]})
    await api.put(f"/skills/{lesson}/video", json={"video_id": videos["T2"]})

    again = (await make_quiz_for(api, lesson)).json()

    assert again["quiz_id"] == first["quiz_id"] and again["video_id"] == videos["T1"]
    assert again["questions"][0]["answered"] is True
    assert again["questions"][0]["correct_index"] == 1  # revealed after answering


async def test_an_existing_quiz_is_served_even_when_the_providers_are_down(api, lesson, gateway):
    gateway(default_quiz(), AIUnavailableError(retry_after_seconds=5))
    first = (await make_quiz_for(api, lesson)).json()

    second = await make_quiz_for(api, lesson)

    assert second.status_code == 200 and second.json()["quiz_id"] == first["quiz_id"]


async def test_few_matching_excerpts_fall_back_to_excerpts_spread_over_the_whole_video(
    api, engine, lesson, videos, gateway
):
    from tests.helpers import set_transcript

    many = [(i * 20, i * 20 + 20, f"filler text number {i} nothing special") for i in range(40)]
    many[5] = (100, 120, "Python is the language we use")  # the only chunk that matches the skill
    await set_transcript(engine, videos["T1"], many)
    fake = gateway(default_quiz())

    await make_quiz_for(api, lesson)

    user = fake.calls[-1]["messages"][1]["content"]
    shown = [line for line in user.splitlines() if line.startswith("[")]
    assert len(shown) == 8
    assert "number 39" in user  # the end of the video is covered
    assert "number 0 " in user  # and the start
