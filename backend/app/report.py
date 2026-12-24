"""Anonymous usage numbers for the Devpost "impact" section.

Run from backend/: uv run python -m app.report [--since 2026-12-26T18:00+02:00]
--since counts only students who first came at that time or later (UTC if no offset), so our own
test sessions stay out.
Only counts: no ids, no goal text, no questions. Needs DATABASE_URL like the server.
"""

import argparse
import asyncio
from datetime import UTC, datetime

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection

from app import db

# One row of counts; "returning" = a student who answered quiz questions on 2+ different days (UTC).
QUERY = text(
    """
    with students as (select id from users where created_at >= :since),
    answers as (
      select g.user_id, a.created_at
      from quiz_answers a
      join quizzes q on q.id = a.quiz_id
      join skills s on s.id = q.skill_id
      join goals g on g.id = s.goal_id
      where g.user_id in (select id from students)
    ),
    xp as (select * from xp_events where user_id in (select id from students))
    select
      (select count(*) from students) as students,
      (select count(*) from goals where user_id in (select id from students)) as goals,
      (select count(*) from xp where kind = 'skill_passed') as skills_passed,
      (select count(*) from user_skills
         where status = 'done' and user_id in (select id from students))
        - (select count(*) from xp where kind = 'skill_passed') as skills_skipped,
      (select count(*) from answers) as quiz_answers,
      (select count(*) from tutor_messages
         where user_id in (select id from students)) as tutor_questions,
      (select coalesce(sum(amount), 0) from xp) as xp_paid,
      (select count(*) from (
         select user_id from answers
         group by user_id
         having count(distinct (created_at at time zone 'UTC')::date) >= 2
       ) r) as returning_students
    """
)

EVERYONE = datetime(1970, 1, 1, tzinfo=UTC)


def parse_since(value: str) -> datetime:
    moment = datetime.fromisoformat(value)
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


async def collect(connection: AsyncConnection, since: datetime = EVERYONE) -> dict[str, int]:
    row = (await connection.execute(QUERY, {"since": since})).mappings().one()
    return {key: int(value) for key, value in row.items()}


async def main(since: datetime) -> None:
    async with db.get_engine().connect() as connection:
        for key, value in (await collect(connection, since)).items():
            print(f"{key.replace('_', ' ')}: {value}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Anonymous usage counts.")
    parser.add_argument("--since", type=parse_since, default=EVERYONE)
    asyncio.run(main(parser.parse_args().since))
