from sqlalchemy import text

from tests.test_cards import deck, make_cards, today
from tests.test_quiz_answer import answer, open_quiz

# default_quiz(): correct answers are question 0 -> 1, question 1 -> 2, question 2 (true/false) -> 0


async def mine(engine) -> list[dict]:
    async with engine.connect() as connection:
        query = text(
            "select f.front, f.back, r.box, r.due_at > now() + interval '23 hours' as tomorrow"
            " from flashcards f left join card_reviews r on r.card_id = f.id"
        )
        return [dict(row) for row in (await connection.execute(query)).mappings().all()]


async def test_a_wrong_answer_makes_a_card_due_tomorrow(api, engine, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)

    body = (await answer(api, quiz_id, 0, 0)).json()

    assert body["correct"] is False and body["review_card_added"] is True
    [card] = await mine(engine)
    assert card["front"] == "What does the kernel do?"
    assert card["back"].startswith("2 two. Why:") and len(card["back"]) <= 300
    assert (card["box"], card["tomorrow"]) == (0, True)
    assert (await today(api))["due_count"] == 0  # tomorrow, not now


async def test_right_and_repeated_answers_add_no_card(api, engine, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)

    right = (await answer(api, quiz_id, 0, 1)).json()
    again = (await answer(api, quiz_id, 0, 0)).json()

    assert right["review_card_added"] is False and again["review_card_added"] is False
    assert await mine(engine) == []


async def test_missing_the_same_question_after_a_retry_adds_no_second_card(
    api, engine, lesson, gateway
):
    quiz_id = await open_quiz(api, lesson, gateway)
    for question in (0, 1, 2):
        await answer(api, quiz_id, question, 0 if question < 2 else 1)  # all wrong
    await api.post(f"/quizzes/{quiz_id}/retry")

    body = (await answer(api, quiz_id, 0, 0)).json()

    assert body["review_card_added"] is False
    assert len(await mine(engine)) == 3


async def test_a_mistake_card_does_not_stop_the_deck_from_being_made(api, lesson, gateway):
    quiz_id = await open_quiz(api, lesson, gateway)
    await answer(api, quiz_id, 0, 0)
    gateway(make_cards())

    cards = (await deck(api, lesson)).json()["cards"]
    again = (await deck(api, lesson)).json()["cards"]

    assert len(cards) == 11 and cards == again
