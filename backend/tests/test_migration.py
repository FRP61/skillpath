import importlib.util
from pathlib import Path

from sqlalchemy import inspect, text


async def test_migration_creates_all_tables(engine):
    async with engine.connect() as connection:
        tables = await connection.run_sync(lambda c: set(inspect(c).get_table_names()))
    assert {"users", "goals", "skills", "skill_edges", "user_skills"} <= tables


MIGRATION_0007 = (
    Path(__file__).resolve().parents[1] / "migrations/versions/0007_align_tutor_messages.py"
)
SHAPE_COLUMNS = (
    "select column_name from information_schema.columns where table_name = 'tutor_messages'"
)
SHAPE_INDEXES = "select indexname from pg_indexes where tablename = 'tutor_messages'"


async def test_migration_0007_repairs_the_draft_shape_of_tutor_messages(session):
    spec = importlib.util.spec_from_file_location("migration_0007", MIGRATION_0007)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    # The draft shape that Neon still has: a question column and one index on user_id.
    draft = (
        "ALTER TABLE tutor_messages ADD COLUMN question text NOT NULL DEFAULT ''",
        "DROP INDEX ix_tutor_messages_user_created",
        "DROP INDEX ix_tutor_messages_skill_id",
        "CREATE INDEX ix_tutor_messages_user_id ON tutor_messages (user_id)",
    )
    for statement in draft:
        await session.execute(text(statement))

    for _ in range(2):  # a second run changes nothing more
        for statement in module.STATEMENTS:
            await session.execute(text(statement))
        columns = set((await session.execute(text(SHAPE_COLUMNS))).scalars().all())
        indexes = set((await session.execute(text(SHAPE_INDEXES))).scalars().all())
        assert "question" not in columns
        assert {"ix_tutor_messages_user_created", "ix_tutor_messages_skill_id"} <= indexes
        assert "ix_tutor_messages_user_id" not in indexes
