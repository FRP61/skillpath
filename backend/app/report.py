"""Anonymous usage numbers for the Devpost "impact" section.

Run from backend/: uv run python -m app.report
Only counts: no ids, no goal text, no questions. Needs DATABASE_URL like the server.
"""

import asyncio

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection

from app import db

# One row of counts; "returning" = a student who answered quiz questions on 2+ different days (UTC).
QUERY = text(
    """
    select
      (select count(*) from users) as students,
      (select count(*) from goals) as goals,
      (select count(*) from xp_events where kind = 'skill_passed') as skills_passed,
      (select count(*) from user_skills where status = 'done')
        - (select count(*) from xp_events where kind = 'skill_passed') as skills_skipped,
      (select count(*) from quiz_answers) as quiz_answers,
      (select count(*) from tutor_messages) as tutor_questions,
      (select coalesce(sum(amount), 0) from xp_events) as xp_paid,
      (select count(*) from (
         select g.user_id
         from quiz_answers a
         join quizzes q on q.id = a.quiz_id
         join skills s on s.id = q.skill_id
         join goals g on g.id = s.goal_id
         group by g.user_id
         having count(distinct (a.created_at at time zone 'UTC')::date) >= 2
       ) r) as returning_students
    """
)


async def collect(connection: AsyncConnection) -> dict[str, int]:
    row = (await connection.execute(QUERY)).mappings().one()
    return {key: int(value) for key, value in row.items()}


async def main() -> None:
    async with db.get_engine().connect() as connection:
        for key, value in (await collect(connection)).items():
            print(f"{key.replace('_', ' ')}: {value}")


if __name__ == "__main__":
    asyncio.run(main())
