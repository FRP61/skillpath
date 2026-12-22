import pytest
from pydantic import ValidationError

from app.ai.outputs import HomeworkOutput, ReviewOutput


def homework(**override):
    data = {
        "title": "Resize an image",
        "task": "Write a function that halves the size of an image.",
        "steps": ["Load the image", "Resize it", "Save it"],
        "criteria": ["The output is half as wide", "The output is half as tall"],
        "minutes": 20,
        "hint": "Look at the shape of the array.",
    }
    return {**data, **override}


def test_a_complete_task_is_accepted():
    assert HomeworkOutput.model_validate(homework()).minutes == 20


@pytest.mark.parametrize(
    "override",
    [
        {"steps": ["only one"]},
        {"steps": [f"step {i}" for i in range(7)]},
        {"criteria": ["only one"]},
        {"criteria": [f"criterion {i}" for i in range(6)]},
        {"criteria": ["Same", " same "]},
        {"minutes": 4},
        {"minutes": 121},
        {"title": "  "},
        {"task": "x" * 1501},
        {"hint": ""},
    ],
)
def test_an_incomplete_or_oversized_task_is_rejected(override):
    with pytest.raises(ValidationError):
        HomeworkOutput.model_validate(homework(**override))


def review(**override):
    data = {
        "criteria": [
            {"met": True, "comment": "Works."},
            {"met": False, "comment": "Wrong height."},
        ],
        "summary": "Almost there.",
        "next_step": "Fix the height.",
    }
    return {**data, **override}


def test_a_review_with_verdicts_is_accepted():
    assert len(ReviewOutput.model_validate(review()).criteria) == 2


@pytest.mark.parametrize(
    "override",
    [
        {"criteria": []},
        {"criteria": [{"met": True, "comment": "x"}] * 6},
        {"criteria": [{"met": "maybe", "comment": "x"}]},
        {"criteria": [{"met": True, "comment": "x" * 301}]},
        {"summary": ""},
        {"next_step": ""},
    ],
)
def test_a_broken_review_is_rejected(override):
    with pytest.raises(ValidationError):
        ReviewOutput.model_validate(review(**override))
