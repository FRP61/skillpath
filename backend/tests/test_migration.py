from sqlalchemy import inspect


async def test_migration_creates_all_tables(engine):
    async with engine.connect() as connection:
        tables = await connection.run_sync(lambda c: set(inspect(c).get_table_names()))
    assert {"users", "goals", "skills", "skill_edges", "user_skills"} <= tables
