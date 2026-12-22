from uuid import uuid4

import pytest

from app import slots
from app.ai.gateway import AIUnavailableError, get_gateway
from app.models.user import User
from app.routers import cards, goals, homework, me, placement, quizzes, skills
from app.services.errors import RateLimitedError
from tests.helpers import start_session


@pytest.fixture(autouse=True)
def empty_slots():
    slots._in_flight.clear()
    yield
    slots._in_flight.clear()


async def take(user):
    slot = slots.ai_slot(user)
    await anext(slot)
    return slot


async def test_one_student_has_at_most_three_ai_requests_in_flight():
    student = User(id=uuid4())
    first, _second, _third = await take(student), await take(student), await take(student)

    with pytest.raises(RateLimitedError) as error:
        await take(student)
    assert error.value.retry_after_seconds > 0

    await first.aclose()  # one finished: there is room again
    _fourth = await take(student)


async def test_all_students_together_are_capped_so_the_pool_keeps_free_connections(monkeypatch):
    monkeypatch.setattr(slots, "MAX_TOTAL", 1)
    _held = await take(User(id=uuid4()))  # keep a reference: a dropped generator frees its slot

    with pytest.raises(AIUnavailableError):
        await take(User(id=uuid4()))


async def test_a_failed_request_gives_its_slot_back():
    student = User(id=uuid4())
    slot = await take(student)

    with pytest.raises(ValueError):
        await slot.athrow(ValueError("the AI call failed"))

    assert not slots._in_flight


def test_the_cap_leaves_the_pool_room_for_other_requests():
    # Each AI request holds one connection and takes one more to record the call.
    assert 2 * slots.MAX_TOTAL < 10 + 20


def test_every_endpoint_that_can_call_the_ai_takes_a_slot():
    def calls(dependant):
        yield dependant.call
        for child in dependant.dependencies:
            yield from calls(child)

    routes = [
        route
        for module in (cards, goals, homework, me, placement, quizzes, skills)
        for route in module.router.routes
        if get_gateway in calls(route.dependant)
    ]

    assert len(routes) == 9
    assert all(slots.ai_slot in calls(route.dependant) for route in routes)


async def test_a_student_over_the_limit_gets_429_and_no_ai_call(
    api, gateway, created_users, monkeypatch
):
    monkeypatch.setattr(slots, "MAX_PER_USER", 0)
    fake = gateway()
    await start_session(api, created_users)

    response = await api.post("/goals", json={"text": "Data Engineer", "level": "beginner"})

    assert (response.status_code, response.json()) == (429, {"detail": "rate_limited"})
    assert int(response.headers["Retry-After"]) > 0
    assert fake.calls == []


async def test_a_finished_or_rejected_request_leaves_no_slot_taken(api, gateway, created_users):
    gateway()
    await start_session(api, created_users)

    ok = await api.post("/goals", json={"text": "Data Engineer", "level": "beginner"})
    bad = await api.post("/goals", json={"text": "x", "level": "beginner"})

    assert (ok.status_code, bad.status_code) == (201, 422)
    assert not slots._in_flight
