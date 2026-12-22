from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from tests.helpers import start_session
from tests.test_cards import deck, make_cards
from tests.test_homework import make_homework, make_review, submit
from tests.test_quiz import default_quiz
from tests.test_quiz_answer import pass_quiz

OWNED = ("goals", "user_skills", "xp_events", "card_reviews", "homework_submissions")


async def rows(engine, user_id) -> dict[str, int]:
    async with engine.connect() as connection:
        counts = {}
        for table in OWNED:
            query = text(f"select count(*) from {table} where user_id = :u")  # noqa: S608
            counts[table] = (await connection.execute(query, {"u": user_id})).scalar_one()
        return counts


async def quiz_answers(engine) -> int:
    async with engine.connect() as connection:
        return (await connection.execute(text("select count(*) from quiz_answers"))).scalar_one()


async def test_deleting_the_account_needs_a_session(api):
    assert (await api.delete("/me")).status_code == 401


async def test_deleting_the_account_erases_everything_the_student_made(
    api, engine, lesson, videos, gateway, created_users
):
    gateway(make_cards(), make_homework(), make_review(True, True), default_quiz())
    cards = (await deck(api, lesson)).json()["cards"]
    await api.post(f"/review/{cards[0]['id']}", json={"known": True})
    homework_id = (await api.post(f"/skills/{lesson}/homework")).json()["id"]
    await submit(api, homework_id)  # passed: XP, a stored submission
    await pass_quiz(api, None, lesson, videos["T1"])  # a quiz with answers
    user_id = created_users[-1]
    before = await rows(engine, user_id)
    assert all(before.values())  # the student really has data in every table
    assert await quiz_answers(engine) > 0

    response = await api.delete("/me")

    assert response.status_code == 204
    assert await rows(engine, user_id) == dict.fromkeys(OWNED, 0)
    assert await quiz_answers(engine) == 0  # no user_id here: they go with the skill
    assert (await api.get("/me/progress")).status_code == 401  # the old cookie is dead
    assert (await api.delete("/me")).status_code == 401


async def test_deleting_one_account_leaves_other_students_alone(
    api, app, engine, lesson, gateway, created_users
):
    mine = created_users[-1]
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        other_id = created_users[-1]
        await other.post("/goals", json={"text": "Data Engineer", "level": "beginner"})
        await api.delete("/me")

        assert (await rows(engine, other_id))["goals"] == 1
        assert (await other.get("/me/progress")).status_code == 200
    assert (await rows(engine, mine))["goals"] == 0
