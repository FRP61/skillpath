import hashlib
import json
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import QuizOutput
from app.ai.prompts.quiz_v1 import PROMPT_VERSION, build_messages
from app.models.quiz import Quiz, QuizAnswer
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.quizzes import QuizzesRepo
from app.repositories.sources import SegmentIn, SkillVideosRepo, VideosRepo
from app.schemas.quiz import QuestionView, QuizResponse
from app.services.lesson import NoVideoChosenError
from app.tutor.retrieval import retrieve

EXCERPTS = 8
MIN_MATCHES = 3  # fewer matching excerpts than this: use ones spread over the whole video


def _pick_excerpts(segments: list[SegmentIn], query: str) -> list[SegmentIn]:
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
    if video is None:
        raise NoVideoChosenError

    segments = [
        SegmentIn(s.start_seconds, s.end_seconds, s.text)
        for s in await VideosRepo(db).get_transcript(video.video.id)
    ]
    excerpts = _pick_excerpts(segments, f"{skill.name} {skill.description}")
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
        stored.append(
            {
                "type": q.type,
                "prompt": q.prompt,
                "options": q.options,
                "correct_index": q.correct_index,
                "explanation": q.explanation,
                "start_seconds": int(excerpts[q.source - 1].start_seconds) if has_source else None,
            }
        )
    quiz = await quizzes.create_if_absent(
        skill.id, video.video.id, json.dumps({"questions": stored})
    )
    return quiz_view(quiz, await quizzes.answers(quiz.id))
