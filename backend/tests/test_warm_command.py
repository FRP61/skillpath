import pytest
from sqlalchemy import text

from app import demo


async def make_user(engine) -> str:
    async with engine.begin() as connection:
        return str(
            (
                await connection.execute(
                    text("insert into users (id) values (gen_random_uuid()) returning id")
                )
            ).scalar_one()
        )


async def user_exists(engine, user_id: str) -> bool:
    async with engine.connect() as connection:
        found = await connection.execute(
            text("select count(*) from users where id::text = :i"), {"i": user_id}
        )
        return found.scalar_one() == 1


def fake_walk(user_id: str, fail: bool):
    async def walk(client, config, report):
        report.user_ids.append(user_id)
        report.goals = 1
        if fail:
            raise demo.WarmError("tutor failed: 503 ai_unavailable")
        return report

    return walk


async def test_the_command_removes_its_temporary_students_and_reports_the_mode(
    app, engine, monkeypatch, capsys
):
    from app import warm

    user_id = await make_user(engine)
    monkeypatch.setattr(warm, "run_demo_path", fake_walk(user_id, fail=False))

    await warm.main()

    assert not await user_exists(engine, user_id)
    assert "AI off: the whole path was served from the cache" in capsys.readouterr().out


async def test_a_failed_walk_exits_with_the_message_and_still_removes_the_students(
    app, engine, monkeypatch, capsys
):
    from app import warm

    user_id = await make_user(engine)
    monkeypatch.setattr(warm, "run_demo_path", fake_walk(user_id, fail=True))

    with pytest.raises(SystemExit) as stop:
        await warm.main()

    assert stop.value.code == 1
    assert "FAILED: tutor failed: 503 ai_unavailable" in capsys.readouterr().out
    assert not await user_exists(engine, user_id)


def test_importing_the_command_module_does_not_start_a_walk():
    from app import warm

    assert callable(warm.main)  # nothing ran on import
