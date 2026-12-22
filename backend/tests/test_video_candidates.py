from types import SimpleNamespace

from app.services.videos import closest_candidates


def candidate(title: str, source: str, transcript: bool = True):
    return SimpleNamespace(
        video=SimpleNamespace(title=title),
        source=SimpleNamespace(name=source),
        has_transcript=transcript,
    )


ALGEBRA = [candidate(f"{i}. Lecture about matrices", "MIT Linear Algebra") for i in range(50)]
VISION = candidate("Lecture 9: Edge detection", "MIT Machine Vision", transcript=False)
PYTHON = candidate("Lecture 0 - Functions, Variables", "Programming with Python")


def titles(found):
    return [c.video.title for c in found]


def test_videos_about_the_skill_come_first_however_late_they_sort():
    found = closest_candidates([*ALGEBRA, VISION], "Edge Detection", "For machine vision", 40)

    assert found[0] is VISION and len(found) == 40


def test_the_course_name_counts_when_the_title_says_nothing():
    found = closest_candidates([*ALGEBRA, PYTHON], "Python Programming", "", 3)

    assert found[0] is PYTHON


def test_without_a_match_the_order_is_kept():
    given = [VISION, PYTHON, *ALGEBRA[:3]]

    assert titles(closest_candidates(given, "Cooking", "", 3)) == titles(given[:3])


def test_words_of_the_description_and_generic_words_do_not_beat_the_name():
    vague = [candidate(f"Lecture {i}: Introduction", "Learning Course") for i in range(5)]
    broad = candidate("Matrices in machine vision", "MIT Machine Vision")
    exact = candidate("Gradient descent", "Some Course")

    found = closest_candidates(
        [*vague, broad, exact], "Gradient Descent", "Introduction to learning with matrices", 2
    )

    assert titles(found) == ["Gradient descent", "Matrices in machine vision"]


def test_a_course_word_repeated_in_the_title_counts_once():
    course = "Programming Methodology"
    repeated = [candidate(f"Lecture {i} | {course}", course) for i in range(50)]

    found = closest_candidates([*repeated, PYTHON], "Python Programming", "", 3)

    assert found[0] is PYTHON


def test_a_course_word_that_only_some_titles_have_still_counts():
    course = "Linear Algebra"
    about = candidate("Geometry of Linear Algebra", course)
    others = [candidate(f"Quiz {i} review", course) for i in range(5)]

    found = closest_candidates([*others, about], "Linear Algebra", "", 1)

    assert found == [about]
