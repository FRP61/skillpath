from datetime import UTC, datetime, timedelta

from sqlalchemy import text

from app.report import collect, parse_since
from tests.test_quiz import default_quiz
from tests.test_quiz_answer import answer


async def test_the_report_counts_students_answers_and_xp(api, engine, lesson, gateway):
    gateway(default_quiz())
    quiz_id = (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]
    for question, choice in ((0, 1), (1, 2), (2, 0)):  # all correct: passes the skill
        await answer(api, quiz_id, question, choice)

    async with engine.connect() as connection:
        counts = await collect(connection)

    assert counts["students"] == 1
    assert counts["goals"] == 1
    assert counts["skills_passed"] == 1
    assert counts["quiz_answers"] == 3
    assert counts["tutor_questions"] == 0
    assert counts["xp_paid"] == 80  # 3 x 10 for the answers + 50 for passing
    assert counts["returning_students"] == 0  # everything happened today


async def test_a_student_active_on_two_days_counts_as_returning(api, engine, lesson, gateway):
    gateway(default_quiz())
    quiz_id = (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]
    await answer(api, quiz_id, 0, 1)
    await answer(api, quiz_id, 1, 2)
    async with engine.begin() as connection:  # move one answer to yesterday
        await connection.execute(
            text(
                "update quiz_answers set created_at = created_at - interval '1 day'"
                " where question_index = 0"
            )
        )
        counts = await collect(connection)

    assert counts["returning_students"] == 1


async def test_the_report_leaves_out_students_from_before_the_given_time(
    api, engine, lesson, gateway
):
    gateway(default_quiz())
    quiz_id = (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]
    await answer(api, quiz_id, 0, 1)
    now = datetime.now(UTC)

    async with engine.connect() as connection:
        later = await collect(connection, since=now + timedelta(minutes=1))
        earlier = await collect(connection, since=now - timedelta(hours=1))

    assert set(later.values()) == {0}
    assert earlier["students"] == 1 and earlier["goals"] == 1 and earlier["quiz_answers"] == 1
    assert earlier["xp_paid"] == 10


def test_the_since_argument_is_read_as_utc():
    assert parse_since("2026-12-25") == datetime(2026, 12, 25, tzinfo=UTC)
    assert parse_since("2026-12-25T18:30+02:00") == datetime(2026, 12, 25, 16, 30, tzinfo=UTC)
