from tests.test_cards import deck, make_cards, today
from tests.test_quiz_answer import pass_quiz, skill_ids


async def get_today(api, **params):
    return await api.get("/me/today", params={"tz": "UTC", **params})


async def test_today_needs_a_session_and_a_real_time_zone(api, created_users):
    from tests.helpers import start_session

    assert (await get_today(api)).status_code == 401
    await start_session(api, created_users)
    bad = await get_today(api, tz="Mars/Base")
    assert (bad.status_code, bad.json()) == (400, {"detail": "invalid_time_zone"})


async def test_a_student_without_a_goal_has_nothing_to_do_yet(api, created_users):
    from tests.helpers import start_session

    await start_session(api, created_users)

    body = (await get_today(api)).json()

    assert body["next_skill"] is None and body["due_cards"] == 0
    assert body["progress"] == (await api.get("/me/progress", params={"tz": "UTC"})).json()


async def test_the_next_skill_is_the_first_open_one_of_the_newest_goal(api, lesson):
    body = (await get_today(api)).json()

    assert body["next_skill"]["id"] == lesson
    assert body["next_skill"]["name"] == "Python"
    assert body["next_skill"]["goal"] == "Computer Vision Engineer"
    assert body["next_skill"]["goal_id"]


async def test_the_next_skill_moves_on_when_a_skill_is_passed(api, engine, lesson, videos, gateway):
    from tests.test_quiz import default_quiz

    gateway(default_quiz())
    await pass_quiz(api, None, lesson, videos["T1"])

    body = (await get_today(api)).json()

    assert body["next_skill"]["id"] == (await skill_ids(engine))["Math"]  # open, next in the map
    assert body["progress"]["xp"] > 0


async def test_cards_waiting_for_review_are_counted(api, lesson, gateway):
    gateway(make_cards())
    await deck(api, lesson)

    assert (await get_today(api)).json()["due_cards"] == (await today(api))["due_count"] == 10


async def test_with_two_goals_the_newest_one_leads(api, lesson):
    created = await api.post("/goals", json={"text": "Data Engineer", "level": "beginner"})

    body = (await get_today(api)).json()

    assert body["next_skill"]["goal_id"] == created.json()["goal_id"]
    assert body["next_skill"]["goal"] == "Data Engineer"


async def test_another_student_sees_none_of_it(api, app, lesson, gateway, created_users):
    from httpx import ASGITransport, AsyncClient

    from tests.helpers import start_session

    gateway(make_cards())
    await deck(api, lesson)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        body = (await get_today(other)).json()

    assert body["next_skill"] is None and body["due_cards"] == 0
