from httpx import ASGITransport, AsyncClient

from tests.helpers import start_session
from tests.test_homework import make_homework, make_review, submit
from tests.test_quiz import default_quiz
from tests.test_quiz_answer import pass_quiz


def visitor(app) -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


async def make(api, **body) -> str:
    response = await api.post("/me/passport", json=body)
    assert response.status_code == 200
    return response.json()["token"]


async def view(app, token: str):
    async with visitor(app) as stranger:  # no session, no cookie
        return await stranger.get(f"/passports/{token}")


async def test_the_link_is_made_once_and_the_name_can_change(api, app, lesson):
    first = await make(api, name="  Sam  ")
    second = await make(api, name="Alex")

    assert first == second and len(first) >= 30
    assert (await view(app, first)).json()["name"] == "Alex"
    await make(api)  # no name sent: it stays
    assert (await view(app, first)).json()["name"] == "Alex"
    await make(api, name="")
    assert (await view(app, first)).json()["name"] is None


async def test_a_stranger_sees_only_skills_with_evidence(api, app, videos, lesson, gateway):
    gateway(default_quiz())
    await pass_quiz(api, None, lesson, videos["T1"])
    token = await make(api)

    body = (await view(app, token)).json()

    assert body["name"] is None and body["xp"] > 0 and body["level"] >= 1
    [goal] = body["goals"]
    assert goal["goal"] == "Computer Vision Engineer"
    [skill] = goal["skills"]  # the other four have no evidence
    assert (skill["name"], skill["quiz_correct"], skill["quiz_total"]) == ("Python", 3, 3)
    assert skill["passed_on"] and skill["practice_passed"] is False
    assert lesson not in str(body)  # no internal ids


async def test_passed_practice_is_evidence_without_the_submitted_text(api, app, lesson, gateway):
    gateway(make_homework(), make_review(True, True))
    homework_id = (await api.post(f"/skills/{lesson}/homework")).json()["id"]
    await submit(api, homework_id, content="def secret_solution():\n    return 'my own words'\n")

    body = (await view(app, await make(api))).json()

    [skill] = body["goals"][0]["skills"]
    assert skill["practice_passed"] is True and skill["passed_on"] is None
    assert "secret_solution" not in str(body)


async def test_an_unknown_or_revoked_link_is_404(api, app, lesson):
    token = await make(api)
    assert (await view(app, "nope")).status_code == 404

    assert (await api.delete("/me/passport")).status_code == 204
    assert (await api.delete("/me/passport")).status_code == 204

    assert (await view(app, token)).json() == {"detail": "passport_not_found"}


async def test_deleting_the_account_removes_the_link(api, app, lesson):
    token = await make(api)

    await api.delete("/me")

    assert (await view(app, token)).status_code == 404


async def test_a_passport_needs_a_session_and_a_short_name(api, created_users):
    assert (await api.post("/me/passport", json={})).status_code == 401
    await start_session(api, created_users)
    assert (await api.post("/me/passport", json={"name": "x" * 61})).status_code == 422


async def test_the_page_is_never_cached_or_indexed(api, app, lesson):
    headers = (await view(app, await make(api))).headers

    assert headers["cache-control"] == "no-store"
    assert headers["x-robots-tag"] == "noindex"
    assert headers["referrer-policy"] == "no-referrer"


async def test_the_token_does_not_reach_the_log(api, app, lesson, caplog):
    token = await make(api)
    caplog.set_level("INFO")

    await view(app, token)

    # only our own lines: the test client logs the URL it calls
    ours = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("app."))
    assert "/passports/***" in ours and token not in ours


async def test_a_name_cannot_hide_control_or_direction_characters(api, created_users):
    await start_session(api, created_users)

    for bad in ("Sam\nAdmin", "Sam\u202eknir", "Sam\x00"):
        assert (await api.post("/me/passport", json={"name": bad})).status_code == 422
    assert (await api.post("/me/passport", json={"name": "Сергій O'Neil-Ñ"})).status_code == 200


async def test_a_skipped_skill_is_not_proof(api, app, created_users, gateway):
    from tests.test_placement import choices, send, start

    _, _, made = await start(api, created_users, gateway)
    await send(api, made.json()["placement_id"], choices(1, 2, 3))

    assert (await view(app, await make(api))).json()["goals"] == []
