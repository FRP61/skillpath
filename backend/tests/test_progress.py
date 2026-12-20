from sqlalchemy import text

from tests.test_quiz import default_quiz


async def progress(api, **params):
    return await api.get("/me/progress", params=params)


async def test_a_new_student_starts_at_level_one_with_no_streak(api, created_users):
    from tests.helpers import start_session

    await start_session(api, created_users)

    body = (await progress(api, tz="UTC")).json()

    assert body == {
        "xp": 0,
        "level": 1,
        "xp_into_level": 0,
        "xp_for_next_level": 100,
        "streak_days": 0,
    }


async def test_progress_shows_xp_level_and_a_streak_of_today(api, engine, lesson, gateway):
    gateway(default_quiz())
    quiz_id = (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]
    await api.post(f"/quizzes/{quiz_id}/answer", json={"question_index": 0, "choice_index": 1})

    body = (await progress(api, tz="Europe/Kyiv")).json()

    assert (body["xp"], body["level"], body["streak_days"]) == (10, 1, 1)

    async with engine.begin() as connection:  # 240 more xp: level 3
        await connection.execute(
            text(
                "insert into xp_events (id, user_id, kind, amount, ref) "
                "select gen_random_uuid(), user_id, 'test', 240, 'x' from xp_events limit 1"
            )
        )
    body = (await progress(api, tz="UTC")).json()
    assert (body["xp"], body["level"], body["xp_into_level"], body["xp_for_next_level"]) == (
        250,
        3,
        50,
        50,
    )


async def test_streak_counts_the_days_in_the_students_time_zone(api, engine, lesson, gateway):
    gateway(default_quiz())
    quiz_id = (await api.post(f"/skills/{lesson}/quiz")).json()["quiz_id"]
    await api.post(f"/quizzes/{quiz_id}/answer", json={"question_index": 0, "choice_index": 1})
    async with engine.begin() as connection:  # activity on the 3 previous days, around midnight UTC
        for days_ago in (1, 2, 3):
            await connection.execute(
                text(
                    "insert into xp_events (id, user_id, kind, amount, ref, created_at) "
                    "select gen_random_uuid(), user_id, 'test', 1, :ref, "
                    "now() - make_interval(days => :d) "
                    "from xp_events limit 1"
                ),
                {"ref": f"d{days_ago}", "d": days_ago},
            )

    assert (await progress(api, tz="UTC")).json()["streak_days"] == 4


async def test_an_unknown_time_zone_is_rejected(api, created_users):
    from tests.helpers import start_session

    await start_session(api, created_users)
    for tz in ("Mars/Olympus", "", "UTC; drop table"):
        response = await progress(api, tz=tz)
        assert (response.status_code, response.json()) == (400, {"detail": "invalid_time_zone"})


async def test_progress_without_a_time_zone_uses_utc(api, created_users):
    from tests.helpers import start_session

    await start_session(api, created_users)
    assert (await progress(api)).status_code == 200
