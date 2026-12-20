import pytest
from pydantic import ValidationError
from sqlalchemy import text

from app.ai.gateway import AIUnavailableError
from app.ai.outputs import TutorAnswer, VideoChoice, VideoPick
from app.demo import DemoFile, WarmError, WarmReport, run_demo_path
from tests.test_quiz import default_quiz


def config(**overrides) -> DemoFile:
    base = {
        "goals": [{"text": "Computer Vision Engineer", "level": "beginner", "skills": 1}],
        "questions": {"default": ["What is the main idea of this lecture?"]},
        "languages": ["en"],
    }
    return DemoFile.model_validate({**base, **overrides})


def suggestion() -> VideoChoice:
    return VideoChoice(ranked=[VideoPick(number=1, reason="best")])


def tutor_answer() -> TutorAnswer:
    return TutorAnswer(answer="The kernel slides over the image.", sources=[])


async def test_the_demo_path_asks_everything_a_viewer_would_and_reports_it(
    api, videos, gateway, created_users
):
    fake = gateway(suggestion(), tutor_answer(), default_quiz())

    report = await run_demo_path(api, config())
    created_users.extend(report.user_ids)

    assert (report.goals, report.skills, report.suggestions) == (1, 1, 1)
    assert (report.tutor_answers, report.quizzes) == (1, 1)
    assert len(report.user_ids) == 1
    tasks = [c["task"] if "task" in c else "roadmap" for c in fake.calls]
    assert tasks == ["roadmap", "video_rank", "tutor", "quiz"]


async def test_every_question_is_asked_in_every_language(api, videos, gateway, created_users):
    gateway(
        suggestion(), tutor_answer(), tutor_answer(), tutor_answer(), tutor_answer(), default_quiz()
    )
    two_by_two = config(
        questions={"default": ["What is a kernel?", "What is pooling?"]}, languages=["en", "uk"]
    )

    report = await run_demo_path(api, two_by_two)
    created_users.extend(report.user_ids)

    assert report.tutor_answers == 4


async def test_questions_for_a_specific_video_win_over_the_defaults(
    api, engine, videos, gateway, created_users
):
    fake = gateway(suggestion(), tutor_answer(), default_quiz())
    async with engine.connect() as connection:  # T1 has a transcript, so it is ranked first
        youtube_id = (
            await connection.execute(text("select youtube_id from videos where title = 'T1'"))
        ).scalar_one()
    questions = {"default": ["a fallback question"], youtube_id: ["a question for this video"]}

    report = await run_demo_path(api, config(questions=questions))
    created_users.extend(report.user_ids)

    asked = [c for c in fake.calls if c.get("task") == "tutor"]
    assert "a question for this video" in asked[0]["messages"][1]["content"]
    assert "a fallback question" not in asked[0]["messages"][1]["content"]


async def test_an_ai_failure_stops_the_walk_with_a_clear_message_and_keeps_the_report(
    api, videos, gateway, created_users
):
    gateway(suggestion(), AIUnavailableError(retry_after_seconds=30))
    report = WarmReport()

    with pytest.raises(WarmError, match="tutor.*503.*ai_unavailable"):
        await run_demo_path(api, config(), report)
    created_users.extend(report.user_ids)  # so the caller can remove the students

    assert len(report.user_ids) == 1 and report.suggestions == 1 and report.tutor_answers == 0


def test_a_config_that_would_hit_the_tutor_limit_is_rejected():
    many = {"default": [f"Question number {i}?" for i in range(8)]}
    with pytest.raises(ValidationError, match="limit"):
        config(
            goals=[{"text": "Computer Vision Engineer", "level": "beginner", "skills": 2}],
            questions=many,
            languages=["en", "uk"],
        )


def test_unknown_languages_and_levels_are_rejected():
    with pytest.raises(ValidationError):
        config(languages=["xx"])
    with pytest.raises(ValidationError):
        config(goals=[{"text": "Computer Vision Engineer", "level": "expert", "skills": 1}])


def answers_for(skills: int):
    """What the fake AI returns for one question and one language per skill."""
    return [item for _ in range(skills) for item in (suggestion(), tutor_answer(), default_quiz())]


async def test_the_walk_passes_each_quiz_and_follows_the_skills_that_open(
    api, videos, gateway, created_users
):
    gateway(*answers_for(3))
    report = WarmReport()

    await run_demo_path(
        api,
        config(goals=[{"text": "Computer Vision Engineer", "level": "beginner", "skills": 3}]),
        report,
    )
    created_users.extend(report.user_ids)

    # Python and Math are open at the start; passing Python opens NumPy, which is walked third
    assert report.walked == ["Python", "Math", "NumPy"]
    assert (report.skills, report.quizzes, report.tutor_answers) == (3, 3, 3)


async def test_asking_for_more_skills_than_can_be_reached_fails_instead_of_pretending(
    api, videos, gateway, created_users
):
    gateway(*answers_for(5))
    report = WarmReport()

    with pytest.raises(WarmError, match="only 5 skills"):
        await run_demo_path(
            api,
            config(goals=[{"text": "Computer Vision Engineer", "level": "beginner", "skills": 10}]),
            report,
        )
    created_users.extend(report.user_ids)


@pytest.mark.parametrize(
    "bad",
    [
        {"goals": []},
        {"languages": []},
        {"questions": {"default": []}},
        {"questions": {"other": ["a question"]}},
    ],
)
def test_an_empty_or_incomplete_script_is_rejected(bad):
    with pytest.raises(ValidationError):
        config(**bad)
