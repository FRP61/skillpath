"""Walk the demo path like a viewer would, so every answer lands in the AI cache.

With providers switched off the app serves only what is cached (the demo mode), so this walk, run
once while the providers work, is what makes the demo independent of them. The script and the
questions are in seed/demo.json; see docs/DEMO.md.
"""

from dataclasses import dataclass, field
from typing import Annotated

from httpx import AsyncClient
from pydantic import BaseModel, Field, model_validator

from app.models.goal import Level
from app.schemas.tutor import Language
from app.services.tutor import TUTOR_LIMIT_PER_HOUR

MARGIN = 5  # stay clearly under the tutor limit; each goal below uses a fresh student


class DemoGoal(BaseModel):
    text: str
    level: Level
    # How many skills to walk, in learning order: the open ones first, then the ones that open
    # when a quiz is passed. The walk fails if fewer can be reached.
    skills: Annotated[int, Field(ge=1, le=10)] = 2


class DemoFile(BaseModel):
    goals: list[DemoGoal]
    # questions by YouTube id; "default" is used for any other video
    questions: dict[str, list[str]]
    languages: list[Language] = ["en"]

    @model_validator(mode="after")
    def check(self) -> "DemoFile":
        if not self.goals or not self.languages:
            raise ValueError("the script needs at least one goal and one language")
        if "default" not in self.questions or any(not q for q in self.questions.values()):
            raise ValueError('every question list must be filled and "default" must exist')
        most = max(len(q) for q in self.questions.values())
        for goal in self.goals:
            if goal.skills * most * len(self.languages) > TUTOR_LIMIT_PER_HOUR - MARGIN:
                raise ValueError("too many tutor questions for one student: over the hourly limit")
        return self


class WarmError(Exception):
    pass


@dataclass
class WarmReport:
    goals: int = 0
    skills: int = 0
    suggestions: int = 0
    tutor_answers: int = 0
    quizzes: int = 0
    walked: list[str] = field(default_factory=list)  # names of the skills, in order
    user_ids: list[str] = field(default_factory=list)  # students created; the caller removes them


async def _call(client: AsyncClient, step: str, method: str, path: str, **kwargs) -> dict:
    response = await client.request(method, path, **kwargs)
    if response.status_code >= 400:
        try:
            detail = response.json().get("detail")
        except ValueError:
            detail = response.text[:100]
        raise WarmError(f"{step} failed: {response.status_code} {detail}")
    return response.json()


async def _pass_quiz(client: AsyncClient, quiz: dict) -> list[str]:
    """Pass the quiz of a skill and return the ids of the skills that open.

    The first pass answers everything with the first option, which reveals the right answers;
    a failed quiz is retried with them. (Right answers are hidden before answering.)
    """
    path = f"/quizzes/{quiz['quiz_id']}"
    count = len(quiz["questions"])
    revealed, last = [], {}
    for index in range(count):
        last = await _call(
            client,
            "quiz answer",
            "POST",
            f"{path}/answer",
            json={"question_index": index, "choice_index": 0},
        )
        revealed.append(last["correct_index"])
    if not last["passed"]:
        await _call(client, "quiz retry", "POST", f"{path}/retry")
        for index in range(count):
            last = await _call(
                client,
                "quiz answer",
                "POST",
                f"{path}/answer",
                json={"question_index": index, "choice_index": revealed[index]},
            )
    if not last["passed"]:
        raise WarmError("quiz answer failed: the quiz could not be passed")
    return last["unlocked_skill_ids"]


async def run_demo_path(
    client: AsyncClient, config: DemoFile, report: WarmReport | None = None
) -> WarmReport:
    """Fills `report` as it goes, so a caller can clean up the students even after a failure."""
    report = report or WarmReport()
    for goal in config.goals:
        client.cookies.clear()  # every goal is asked by a new student
        session = await _call(client, "session", "POST", "/session")
        report.user_ids.append(session["user_id"])
        created = await _call(
            client, "goal", "POST", "/goals", json={"text": goal.text, "level": goal.level}
        )
        report.goals += 1
        roadmap = await _call(client, "roadmap", "GET", f"/goals/{created['goal_id']}/roadmap")
        by_id = {s["id"]: s for s in roadmap["skills"]}
        queue = [s for s in roadmap["skills"] if s["status"] == "open"]
        walked = 0

        while queue and walked < goal.skills:
            skill = queue.pop(0)
            suggestions = await _call(
                client, "video suggestion", "POST", f"/skills/{skill['id']}/videos/suggest"
            )
            report.suggestions += 1
            chosen_id = suggestions["chosen_video_id"]
            chosen = next(v for v in suggestions["videos"] if v["id"] == chosen_id)
            questions = config.questions.get(chosen["youtube_id"], config.questions["default"])
            for question in questions:
                for language in config.languages:
                    await _call(
                        client,
                        "tutor",
                        "POST",
                        f"/skills/{skill['id']}/tutor",
                        json={"question": question, "language": language},
                    )
                    report.tutor_answers += 1
            quiz = await _call(client, "quiz", "POST", f"/skills/{skill['id']}/quiz")
            report.quizzes += 1
            unlocked = await _pass_quiz(client, quiz)  # the viewer's "next skill opens"
            queue.extend(by_id[i] for i in unlocked if i in by_id)
            walked += 1
            report.skills += 1
            report.walked.append(skill["name"])

        if walked < goal.skills:
            raise WarmError(
                f"only {walked} skills could be reached for {goal.text!r}; "
                f"{goal.skills} were asked for"
            )
    return report
