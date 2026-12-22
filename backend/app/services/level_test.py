"""A short test before the map: it measures the level instead of asking for it."""

import json
from random import shuffle
from uuid import UUID

from pydantic import model_validator
from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import LevelQuestion, LevelTestOutput
from app.ai.prompts.level_test_v1 import PROMPT_VERSION, build_messages
from app.models.level_test import LevelTest
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.level_test import LevelTestRepo
from app.schemas.level_test import LevelQuestionView, LevelTestResult, LevelTestView
from app.services.placement import AlreadySubmittedError
from app.services.quiz import InvalidAnswerError

PASS_FOR_SOME = 5  # right answers out of 8: more than the 4 basic questions
REMEMBERED_TESTS = 3  # their questions are not asked again


def goal_key(text: str) -> str:
    return " ".join(text.split()).casefold()


def _new_only(asked: list[str]) -> type[LevelTestOutput]:
    """LevelTestOutput that rejects a question asked before, so the gateway retries."""
    seen = {prompt.casefold() for prompt in asked}

    class NewQuestions(LevelTestOutput):
        @model_validator(mode="after")
        def not_asked_before(self) -> "NewQuestions":
            if any(q.prompt.casefold() in seen for q in self.questions):
                raise ValueError("write questions that were not asked before, on other topics")
            return self

    return NewQuestions


def _stored(question: LevelQuestion) -> dict:
    options = [question.correct, *question.wrong]
    shuffle(options)
    return {
        "prompt": question.prompt,
        "options": options,
        "correct_index": options.index(question.correct),
    }


def _view(test: LevelTest) -> LevelTestView:
    questions = json.loads(test.content)
    return LevelTestView(
        test_id=test.id,
        questions=[LevelQuestionView(**q) for q in questions],  # drops the answers
    )


async def get_or_create(
    user: User, text: str, db: AsyncSession, gateway: AIGateway
) -> LevelTestView:
    repo = LevelTestRepo(db)
    key = goal_key(text)
    await repo.lock(f"level:{user.id}:{key}")  # two requests ask the AI once
    earlier = await repo.list_newest_first(user.id, key, REMEMBERED_TESTS)
    if earlier and earlier[0].submitted_at is None:
        return _view(earlier[0])
    asked = [q["prompt"] for test in earlier for q in json.loads(test.content)]
    output = await gateway.generate(
        task="level_test",
        prompt_version=PROMPT_VERSION,
        messages=build_messages(text, asked),
        response_model=_new_only(asked),
        cache_parts={"goal": key, "asked": asked},
    )
    content = json.dumps([_stored(q) for q in output.questions])
    return _view(await repo.add(user.id, key, content))


async def submit(
    user: User, test_id: UUID, answers: list[int], db: AsyncSession
) -> LevelTestResult | None:
    """None means the test does not exist or is not the user's. It is taken once."""
    test = await LevelTestRepo(db).get_for_update(test_id, user.id)
    if test is None:
        return None
    if test.submitted_at is not None:
        raise AlreadySubmittedError
    questions = json.loads(test.content)
    if len(answers) != len(questions) or not all(
        0 <= a < len(q["options"]) for a, q in zip(answers, questions, strict=True)
    ):
        raise InvalidAnswerError
    correct = sum(a == q["correct_index"] for a, q in zip(answers, questions, strict=True))
    test.submitted_at = func.now()
    await db.flush()
    goals = await GoalsRepo(db).list_newest_first(user.id)
    return LevelTestResult(
        correct=correct,
        total=len(questions),
        level="some" if correct >= PASS_FOR_SOME else "beginner",
        current_level=next((g.level for g in goals if goal_key(g.text) == test.goal_key), None),
    )
