from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.ai.gateway import AIInvalidOutputError, AIUnavailableError
from app.ai.outputs import CardsOutput
from tests.helpers import skill_id_of, start_session
from tests.test_quiz_answer import skill_ids
from tests.test_video_suggest import locked_skill_id

MISSING = "00000000-0000-0000-0000-000000000000"


def make_cards(count=10, prefix="Term") -> CardsOutput:
    return CardsOutput.model_validate(
        {"cards": [{"front": f"{prefix} {i}", "back": f"Meaning {i}"} for i in range(count)]}
    )


async def deck(api, skill_id):
    return await api.post(f"/skills/{skill_id}/cards")


async def today(api):
    return (await api.get("/review/today")).json()


async def test_the_deck_is_made_once_and_asking_again_calls_no_ai(api, lesson, gateway):
    fake = gateway(make_cards())

    first = await deck(api, lesson)
    second = await deck(api, lesson)

    assert first.status_code == 200
    assert [c["front"] for c in first.json()["cards"]] == [f"Term {i}" for i in range(10)]
    assert second.json() == first.json()
    assert [c for c in fake.calls if c["task"] == "cards"] == fake.calls[-1:]  # one AI call


async def test_cards_need_a_session(api):
    assert (await deck(api, MISSING)).status_code == 401
    assert (await api.get("/review/today")).status_code == 401
    assert (await api.post(f"/review/{MISSING}", json={"known": True})).status_code == 401


async def test_cards_of_another_users_skill_are_404(api, app, lesson, gateway, created_users):
    gateway(make_cards())
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert (await deck(other, lesson)).status_code == 404
    assert (await deck(api, MISSING)).status_code == 404


async def test_a_locked_skill_has_no_deck_and_no_ai_call(api, engine, lesson, gateway):
    fake = gateway(make_cards())
    numpy = await locked_skill_id(engine)

    response = await deck(api, numpy)

    assert (response.status_code, response.json()) == (409, {"detail": "skill_locked"})
    assert fake.calls == []


async def test_a_deck_can_be_made_without_a_chosen_video(api, created_users, gateway):
    fake = gateway(make_cards())
    skill_id = await skill_id_of(api, created_users)

    assert (await deck(api, skill_id)).status_code == 200
    assert "No excerpts" in fake.calls[-1]["messages"][1]["content"]


async def test_excerpts_go_into_the_prompt_as_escaped_data(api, lesson, gateway):
    fake = gateway(make_cards())

    await deck(api, lesson)

    content = fake.calls[-1]["messages"][1]["content"]
    assert "<excerpts>" in content and "<skill>" in content and "<video>" in content
    assert "&lt;b&gt;always&lt;/b&gt;" in content and "<b>" not in content


async def test_ai_errors_map_to_503_and_502(api, lesson, gateway):
    gateway(AIUnavailableError(retry_after_seconds=30), AIInvalidOutputError())

    assert (await deck(api, lesson)).status_code == 503
    assert (await deck(api, lesson)).status_code == 502


async def test_new_cards_are_due_and_a_reviewed_card_leaves_the_queue(api, lesson, gateway):
    gateway(make_cards())
    cards = (await deck(api, lesson)).json()["cards"]

    queue = await today(api)
    assert queue["due_count"] == 10 and len(queue["cards"]) == 10
    assert {"id", "front", "back", "skill_name"} <= set(queue["cards"][0])

    known = await api.post(f"/review/{cards[0]['id']}", json={"known": True})
    unknown = await api.post(f"/review/{cards[1]['id']}", json={"known": False})

    assert known.status_code == unknown.status_code == 200
    assert known.json()["box"] == 1 and unknown.json()["box"] == 0
    ids = {c["id"] for c in (await today(api))["cards"]}
    assert cards[0]["id"] not in ids and cards[1]["id"] not in ids
    assert (await today(api))["due_count"] == 8


async def test_a_card_comes_back_when_it_is_due_most_overdue_first(api, engine, lesson, gateway):
    gateway(make_cards())
    cards = (await deck(api, lesson)).json()["cards"]
    for card in cards[:3]:
        await api.post(f"/review/{card['id']}", json={"known": True})
    async with engine.begin() as connection:  # the 2nd card is 5 days late, the 1st one day
        await connection.execute(
            text("update card_reviews set due_at = now() - interval '5 days' where card_id = :c"),
            {"c": cards[1]["id"]},
        )
        await connection.execute(
            text("update card_reviews set due_at = now() - interval '1 day' where card_id = :c"),
            {"c": cards[0]["id"]},
        )

    queue = await today(api)

    assert [c["id"] for c in queue["cards"][:2]] == [cards[1]["id"], cards[0]["id"]]
    assert queue["cards"][-1]["id"] != cards[2]["id"]  # the third one is not due yet
    assert queue["due_count"] == 9  # 7 new + 2 overdue


async def test_the_queue_shows_20_cards_and_counts_all_that_wait(api, engine, lesson, gateway):
    gateway(make_cards(12, "Python"), make_cards(12, "Math"))
    await deck(api, lesson)
    await deck(api, (await skill_ids(engine))["Math"])

    queue = await today(api)

    assert len(queue["cards"]) == 20 and queue["due_count"] == 24


async def test_a_repeated_review_of_a_card_that_is_not_due_changes_nothing(api, lesson, gateway):
    gateway(make_cards())
    card = (await deck(api, lesson)).json()["cards"][0]["id"]

    first = await api.post(f"/review/{card}", json={"known": True})
    again = await api.post(f"/review/{card}", json={"known": True})

    assert again.status_code == 200 and again.json() == first.json()


async def test_a_card_that_is_due_again_moves_again(api, engine, lesson, gateway):
    gateway(make_cards())
    card = (await deck(api, lesson)).json()["cards"][0]["id"]
    await api.post(f"/review/{card}", json={"known": True})
    async with engine.begin() as connection:
        await connection.execute(
            text("update card_reviews set due_at = now() - interval '1 minute'")
        )

    again = await api.post(f"/review/{card}", json={"known": False})

    assert again.json()["box"] == 0


async def test_another_students_cards_are_never_shown_or_reviewable(
    api, app, lesson, gateway, created_users
):
    gateway(make_cards())
    card = (await deck(api, lesson)).json()["cards"][0]["id"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as other:
        await start_session(other, created_users)
        assert await today(other) == {"cards": [], "due_count": 0}
        assert (await other.post(f"/review/{card}", json={"known": True})).status_code == 404


async def test_the_review_body_must_say_known_or_not(api, lesson, gateway):
    gateway(make_cards())
    card = (await deck(api, lesson)).json()["cards"][0]["id"]

    assert (await api.post(f"/review/{card}", json={})).status_code == 422
    assert (await api.post(f"/review/{MISSING}", json={"known": True})).status_code == 404
