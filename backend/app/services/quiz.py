import hashlib
import json
import math
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import QuizOutput
from app.ai.prompts.quiz_v1 import PROMPT_VERSION, build_messages
from app.models.quiz import Quiz, QuizAnswer
from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.cards import CardsRepo
from app.repositories.goals import GoalsRepo
from app.repositories.quizzes import QuizzesRepo
from app.repositories.sources import SegmentIn, SkillVideosRepo, VideosRepo
from app.repositories.xp import XpRepo
from app.schemas.progress import AnswerResponse
from app.schemas.quiz import QuestionView, QuizResponse
from app.services.errors import SkillLockedError
from app.services.lesson import NoVideoChosenError
from app.srs import next_review
from app.tutor.retrieval import retrieve

XP_CORRECT = 10
XP_SKILL_PASSED = 50
PASS_RATIO = 0.6
EXCERPTS = 8
MIN_MATCHES = 3  # fewer matching excerpts than this: use ones spread over the whole video


def pick_excerpts(segments: list[SegmentIn], query: str) -> list[SegmentIn]:
    """The excerpts about the skill; if none match, evenly spaced ones from the whole video."""
    found = retrieve(segments, query, EXCERPTS)
    if len(found) >= MIN_MATCHES or not segments:
        return found
    count = min(EXCERPTS, len(segments))
    if count == 1:
        return segments[:1]
    last = len(segments) - 1
    return [segments[round(i * last / (count - 1))] for i in range(count)]


def quiz_view(quiz: Quiz, answers: list[QuizAnswer]) -> QuizResponse:
    """The quiz as the student may see it: correct answers only for questions already answered."""
    questions = json.loads(quiz.content)["questions"]
    given = {a.question_index: a for a in answers}
    views = []
    for index, q in enumerate(questions):
        answer = given.get(index)
        view = QuestionView(
            index=index,
            type=q["type"],
            prompt=q["prompt"],
            options=q["options"],
            answered=bool(answer),
        )
        if answer:
            view.choice_index = answer.choice_index
            view.correct = answer.correct
            view.correct_index = q["correct_index"]
            view.explanation = q["explanation"]
            view.start_seconds = q["start_seconds"]
        views.append(view)
    return QuizResponse(
        quiz_id=quiz.id, skill_id=quiz.skill_id, video_id=quiz.video_id, questions=views
    )


async def get_or_create_quiz(
    user: User, skill_id: UUID, db: AsyncSession, gateway: AIGateway
) -> QuizResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    quizzes = QuizzesRepo(db)
    await quizzes.lock_skill(skill.id)  # before reading the video: it may change while we wait
    chosen = await SkillVideosRepo(db).get(skill.id)
    video = await VideosRepo(db).get_candidate(chosen.video_id) if chosen else None

    existing = await quizzes.get_by_skill(skill.id)
    if existing:
        answers = await quizzes.answers(existing.id)
        # The student switched videos and has not answered yet: the old questions and their
        # timestamps no longer fit, so make a new quiz. With answers the quiz stays (progress).
        if not (video and existing.video_id != video.video.id and not answers):
            return quiz_view(existing, answers)
        await quizzes.delete(existing)
    progress = await db.get(UserSkill, (user.id, skill.id))
    if progress is None or progress.status == "locked":  # prerequisites first
        raise SkillLockedError
    if video is None:
        raise NoVideoChosenError

    segments = [
        SegmentIn(s.start_seconds, s.end_seconds, s.text)
        for s in await VideosRepo(db).get_transcript(video.video.id)
    ]
    excerpts = pick_excerpts(segments, f"{skill.name} {skill.description}")
    fingerprint = hashlib.sha256(
        "\n".join(f"{e.start_seconds}|{e.text}" for e in excerpts).encode()
    ).hexdigest()
    output = await gateway.generate(
        task="quiz",
        prompt_version=PROMPT_VERSION,
        messages=build_messages(
            skill.name, skill.description, video.video.title, [e.text for e in excerpts]
        ),
        response_model=QuizOutput,
        cache_parts={
            "skill": skill.name.casefold(),
            "description": skill.description,
            "video": video.video.youtube_id,
            "excerpts": fingerprint,
        },
    )

    # The model gives excerpt numbers; the timestamps come from the transcript.
    stored = []
    for q in output.questions:
        has_source = q.source is not None and 1 <= q.source <= len(excerpts)
        options, correct_index = q.mixed()
        stored.append(
            {
                "type": q.type,
                "prompt": q.prompt,
                "options": options,
                "correct_index": correct_index,
                "explanation": q.explanation,
                "start_seconds": int(excerpts[q.source - 1].start_seconds) if has_source else None,
            }
        )
    quiz = await quizzes.create_if_absent(
        skill.id, video.video.id, json.dumps({"questions": stored})
    )
    return quiz_view(quiz, await quizzes.answers(quiz.id))


class InvalidAnswerError(Exception):
    pass


class RetryNotAllowedError(Exception):
    pass


def _passed(answers: list[QuizAnswer], total: int) -> bool:
    return sum(a.correct for a in answers) >= math.ceil(PASS_RATIO * total)


def _answer_response(question: dict, answer: QuizAnswer, **extra: object) -> AnswerResponse:
    return AnswerResponse(
        correct=answer.correct,
        correct_index=question["correct_index"],
        explanation=question["explanation"],
        start_seconds=question["start_seconds"],
        **extra,
    )


async def _add_mistake_card(user: User, skill_id: UUID, question: dict, db: AsyncSession) -> bool:
    cards = CardsRepo(db)
    right = question["options"][question["correct_index"]]
    back = f"{right.rstrip('.')}. {question['explanation']}"
    card = await cards.add_mistake(skill_id, question["prompt"], back[:300])
    if card is None:
        return False
    box, due_at = next_review(None, False, datetime.now(UTC))  # like "don't know": tomorrow
    await cards.save_review(user.id, card.id, box, due_at)
    return True


async def answer_question(
    user: User, quiz_id: UUID, question_index: int, choice_index: int, db: AsyncSession
) -> AnswerResponse | None:
    """None means the quiz does not exist or is not the user's. The first answer to a question
    counts; XP for a question and for passing a skill is paid once."""
    quizzes = QuizzesRepo(db)
    quiz = await quizzes.get_for_user(quiz_id, user.id)
    if quiz is None:
        return None
    await quizzes.lock_user(user.id)
    questions = json.loads(quiz.content)["questions"]
    if not 0 <= question_index < len(questions):
        raise InvalidAnswerError
    question = questions[question_index]
    if not 0 <= choice_index < len(question["options"]):
        raise InvalidAnswerError

    correct = choice_index == question["correct_index"]
    stored = await quizzes.add_answer(quiz.id, question_index, choice_index, correct)
    answers = await quizzes.answers(quiz.id)
    complete = len(answers) == len(questions)
    passed = _passed(answers, len(questions)) if complete else None
    if not stored:  # a repeat: show what the first answer was, change nothing
        first = next(a for a in answers if a.question_index == question_index)
        return _answer_response(
            question,
            first,
            xp_earned=0,
            already_answered=True,
            quiz_complete=complete,
            passed=passed,
            unlocked_skill_ids=[],
        )

    card_added = not correct and await _add_mistake_card(user, quiz.skill_id, question, db)
    xp_repo = XpRepo(db)
    earned = 0
    # Keyed by skill, not by quiz: a new quiz for the same skill (another video) cannot pay again.
    ref = f"{quiz.skill_id}:{question_index}"
    if correct and await xp_repo.award(user.id, "quiz_correct", ref, XP_CORRECT):
        earned += XP_CORRECT
    unlocked: list[UUID] = []
    if passed:
        goals = GoalsRepo(db)
        if await xp_repo.award(user.id, "skill_passed", str(quiz.skill_id), XP_SKILL_PASSED):
            earned += XP_SKILL_PASSED
        await goals.mark_done(user.id, quiz.skill_id)
        unlocked = await goals.unlock_dependents(user.id, quiz.skill_id)
    mine = next(a for a in answers if a.question_index == question_index)
    return _answer_response(
        question,
        mine,
        xp_earned=earned,
        already_answered=False,
        quiz_complete=complete,
        passed=passed,
        unlocked_skill_ids=unlocked,
        review_card_added=card_added,
    )


async def retry_quiz(user: User, quiz_id: UUID, db: AsyncSession) -> QuizResponse | None:
    """Clear the answers of a finished quiz that was not passed. XP already paid stays paid and is
    not paid again, so retrying cannot farm XP."""
    quizzes = QuizzesRepo(db)
    quiz = await quizzes.get_for_user(quiz_id, user.id)
    if quiz is None:
        return None
    total = len(json.loads(quiz.content)["questions"])
    answers = await quizzes.answers(quiz.id)
    if len(answers) != total or _passed(answers, total):
        raise RetryNotAllowedError
    await quizzes.delete_answers(quiz.id)
    return quiz_view(quiz, [])
