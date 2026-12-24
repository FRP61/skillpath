import pytest
from pydantic import ValidationError

from app.ai.outputs import QuizOutput
from app.ai.prompts.cards_v1 import build_messages as cards_messages
from app.ai.prompts.quiz_v1 import build_messages as quiz_messages


def choice(prompt="What is a kernel?", correct="A", wrong=("B", "C"), source=None):
    return {
        "type": "choice",
        "prompt": prompt,
        "correct": correct,
        "wrong": list(wrong),
        "explanation": "Because.",
        "source": source,
    }


def true_false(prompt="A kernel slides over the image.", correct="True", wrong=("False",)):
    return {
        "type": "true_false",
        "prompt": prompt,
        "correct": correct,
        "wrong": list(wrong),
        "explanation": "Because.",
    }


def quiz(*questions):
    return {"questions": list(questions)}


THREE = [choice("Q1?"), choice("Q2?"), true_false("Q3 is true.")]


def test_a_valid_quiz_is_accepted():
    parsed = QuizOutput.model_validate(quiz(*THREE))
    assert [q.type for q in parsed.questions] == ["choice", "choice", "true_false"]


def test_between_three_and_five_questions():
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(*THREE[:2]))
    six = [choice(f"Q{i}?") for i in range(6)]
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(*six))
    assert (
        len(QuizOutput.model_validate(quiz(*[choice(f"Q{i}?") for i in range(5)])).questions) == 5
    )


@pytest.mark.parametrize("wrong", [("B",), ("B", "C", "D", "E")])
def test_choice_questions_have_three_or_four_options(wrong):
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(wrong=wrong), *THREE[1:]))


def test_options_must_be_different_and_not_empty():
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(wrong=("a", "C")), *THREE[1:]))
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(wrong=("B", " ")), *THREE[1:]))


def test_the_server_mixes_the_options_and_knows_the_right_one(monkeypatch):
    monkeypatch.setattr("app.ai.outputs.shuffle", list.reverse)
    question = QuizOutput.model_validate(quiz(*THREE)).questions[0]
    assert question.mixed() == (["C", "B", "A"], 2)


@pytest.mark.parametrize(
    ("correct", "wrong", "expected"),
    [
        ("True", "False", 0),
        ("False", "True", 1),
        ("Yes", "No", 0),
        ("No", "Yes", 1),
        ("true", "FALSE", 0),
        ("FALSE", "true", 1),
        (False, True, 1),  # a model may write JSON booleans
    ],
)
def test_true_false_is_always_shown_as_true_then_false(correct, wrong, expected):
    questions = [*THREE[:2], true_false(correct=correct, wrong=(wrong,))]
    question = QuizOutput.model_validate(quiz(*questions)).questions[2]
    assert question.mixed() == (["True", "False"], expected)


@pytest.mark.parametrize(
    ("correct", "wrong"),
    [("Maybe", ("Sometimes",)), ("Yes", ("Maybe",)), ("True", ("True",)), ("A", ("B", "C"))],
)
def test_true_false_with_other_options_is_rejected(correct, wrong):
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(*THREE[:2], true_false(correct=correct, wrong=wrong)))


def test_prompts_must_be_unique_ignoring_case():
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice("Same?"), choice("same?"), *THREE[2:]))


def test_the_quiz_and_cards_prompts_keep_the_excerpts_out_of_sight():
    for messages in (quiz_messages("S", "D", "V", []), cards_messages("S", "D", "V", [])):
        assert "The student never sees the excerpts" in messages[0]["content"]
