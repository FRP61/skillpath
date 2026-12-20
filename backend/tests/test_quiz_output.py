import pytest
from pydantic import ValidationError

from app.ai.outputs import QuizOutput


def choice(prompt="What is a kernel?", options=("A", "B", "C"), correct=0, source=None):
    return {
        "type": "choice",
        "prompt": prompt,
        "options": list(options),
        "correct_index": correct,
        "explanation": "Because.",
        "source": source,
    }


def true_false(prompt="A kernel slides over the image.", correct=0, options=("True", "False")):
    return {
        "type": "true_false",
        "prompt": prompt,
        "options": list(options),
        "correct_index": correct,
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


@pytest.mark.parametrize("options", [("A", "B"), ("A", "B", "C", "D", "E")])
def test_choice_questions_have_three_or_four_options(options):
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(options=options), *THREE[1:]))


def test_options_must_be_different_and_not_empty():
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(options=("A", "a", "C")), *THREE[1:]))
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(options=("A", " ", "C")), *THREE[1:]))


@pytest.mark.parametrize("correct", [-1, 3, 99])
def test_correct_index_must_point_at_an_option(correct):
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice(correct=correct), *THREE[1:]))


@pytest.mark.parametrize(
    ("options", "correct", "expected"),
    [
        (("True", "False"), 0, 0),
        (("False", "True"), 0, 1),  # the model put False first: "False" is still the answer
        (("False", "True"), 1, 0),
        (("Yes", "No"), 0, 0),
        (("No", "Yes"), 0, 1),
        (("true", "FALSE"), 1, 1),
    ],
)
def test_true_false_answers_are_matched_by_their_text_not_their_position(
    options, correct, expected
):
    questions = [*THREE[:2], true_false(options=options, correct=correct)]
    question = QuizOutput.model_validate(quiz(*questions)).questions[2]
    assert question.options == ["True", "False"]
    assert question.correct_index == expected


@pytest.mark.parametrize("options", [("Maybe", "Sometimes"), ("True", "True"), ("A", "B", "C")])
def test_true_false_with_other_options_is_rejected(options):
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(*THREE[:2], true_false(options=options)))


def test_prompts_must_be_unique_ignoring_case():
    with pytest.raises(ValidationError):
        QuizOutput.model_validate(quiz(choice("Same?"), choice("same?"), *THREE[2:]))
