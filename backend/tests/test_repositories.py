from datetime import timedelta
from uuid import uuid4

import pytest
from sqlalchemy import func, text, update
from sqlalchemy.exc import IntegrityError

from app.models.goal import Goal
from app.repositories.goals import GoalsRepo, NewSkill
from app.repositories.users import UsersRepo


async def test_users_repo_creates_and_gets_user(session):
    users = UsersRepo(session)
    user = await users.create()
    assert (await users.get(user.id)).id == user.id
    assert await users.get(uuid4()) is None


async def test_goal_belongs_to_user(session):
    users, goals = UsersRepo(session), GoalsRepo(session)
    owner, other = await users.create(), await users.create()
    goal = await goals.create(owner.id, "Computer Vision Engineer", "beginner")
    await goals.add_roadmap(goal.id, [NewSkill("Python", "Basics", [])])

    assert len(await goals.get_roadmap(goal.id, owner.id)) == 1
    assert await goals.get_roadmap(goal.id, other.id) == []


async def test_find_recent_matches_only_same_text_level_and_window(session):
    users, goals = UsersRepo(session), GoalsRepo(session)
    user, other = await users.create(), await users.create()
    goal = await goals.create(user.id, "Computer Vision Engineer", "beginner")

    found = await goals.find_recent(user.id, "Computer Vision Engineer", "beginner", 60)
    assert found.id == goal.id
    assert await goals.find_recent(user.id, "Computer Vision Engineer", "some", 60) is None
    assert await goals.find_recent(user.id, "NLP Engineer", "beginner", 60) is None
    assert await goals.find_recent(other.id, "Computer Vision Engineer", "beginner", 60) is None

    await session.execute(
        update(Goal)
        .where(Goal.id == goal.id)
        .values(created_at=func.now() - timedelta(seconds=120))
    )
    assert await goals.find_recent(user.id, "Computer Vision Engineer", "beginner", 60) is None


async def test_add_roadmap_sets_open_for_skills_without_requirements_and_locked_for_others(
    session,
):
    users, goals = UsersRepo(session), GoalsRepo(session)
    user = await users.create()
    goal = await goals.create(user.id, "Computer Vision Engineer", "beginner")
    await goals.add_roadmap(
        goal.id,
        [
            NewSkill("Python", "Basics", []),
            NewSkill("NumPy", "Arrays", ["Python"]),
            NewSkill("OpenCV", "Images", ["Python", "NumPy"]),
        ],
    )

    rows = await goals.get_roadmap(goal.id, user.id)
    by_name = {row.name: row for row in rows}

    assert [row.name for row in rows] == ["Python", "NumPy", "OpenCV"]
    assert [row.status for row in rows] == ["open", "locked", "locked"]
    assert by_name["Python"].requires == []
    assert by_name["NumPy"].requires == [by_name["Python"].id]
    assert set(by_name["OpenCV"].requires) == {by_name["Python"].id, by_name["NumPy"].id}


async def test_find_recent_ignores_the_session_time_zone(session):
    users, goals = UsersRepo(session), GoalsRepo(session)
    user = await users.create()
    goal = await goals.create(user.id, "Computer Vision Engineer", "beginner")

    await session.execute(text("set local time zone 'Pacific/Auckland'"))

    found = await goals.find_recent(user.id, "Computer Vision Engineer", "beginner", 60)
    assert found is not None and found.id == goal.id


async def test_skill_names_are_unique_within_a_goal_and_cannot_require_themselves(session):
    users, goals = UsersRepo(session), GoalsRepo(session)
    user = await users.create()
    goal = await goals.create(user.id, "Computer Vision Engineer", "beginner")

    with pytest.raises(IntegrityError):
        async with session.begin_nested():
            await goals.add_roadmap(
                goal.id, [NewSkill("Python", "", []), NewSkill("Python", "", [])]
            )
    with pytest.raises(IntegrityError):
        async with session.begin_nested():
            await goals.add_roadmap(goal.id, [NewSkill("Python", "", ["Python"])])


async def test_get_goal_returns_it_only_for_its_owner(session):
    users, goals = UsersRepo(session), GoalsRepo(session)
    owner, other = await users.create(), await users.create()
    goal = await goals.create(owner.id, "Computer Vision Engineer", "beginner")

    assert (await goals.get(goal.id, owner.id)).id == goal.id
    assert await goals.get(goal.id, other.id) is None
    assert await goals.get(uuid4(), owner.id) is None
