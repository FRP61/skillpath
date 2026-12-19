import pytest
from pydantic import ValidationError

from app.ai.outputs import RoadmapOutput, RoadmapSkill


def skill(name: str, *requires: str) -> dict:
    return {"name": name, "description": f"About {name}", "requires": list(requires)}


def roadmap(*skills: dict) -> dict:
    return {"skills": list(skills)}


VALID = [
    skill("Python"),
    skill("NumPy", "Python"),
    skill("Image basics", "NumPy"),
    skill("OpenCV", "Image basics", "Python"),
    skill("CNNs", "NumPy"),
]


def test_valid_roadmap_is_accepted():
    output = RoadmapOutput.model_validate(roadmap(*VALID))
    assert [s.name for s in output.skills][0] == "Python"
    assert isinstance(output.skills[0], RoadmapSkill)


def test_roadmap_output_rejects_cycle():
    cyclic = [skill("A", "B"), skill("B", "C"), skill("C", "A"), skill("D"), skill("E")]
    with pytest.raises(ValidationError, match="cycle"):
        RoadmapOutput.model_validate(roadmap(*cyclic))


def test_roadmap_output_rejects_a_skill_that_requires_itself():
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*VALID[:4], skill("Self", "Self")))


def test_roadmap_output_rejects_duplicate_names():
    duplicated = [*VALID[:4], skill("python")]  # same name, different case
    with pytest.raises(ValidationError, match="duplicate"):
        RoadmapOutput.model_validate(roadmap(*duplicated))


def test_roadmap_output_rejects_unknown_requires():
    with pytest.raises(ValidationError, match="unknown"):
        RoadmapOutput.model_validate(roadmap(*VALID[:4], skill("Extra", "Does not exist")))


def test_roadmap_output_rejects_repeated_requires():
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*VALID[:4], skill("Extra", "Python", "Python")))


def test_roadmap_output_rejects_fewer_than_5_and_more_than_15():
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*VALID[:4]))
    sixteen = [skill(f"Skill {i}") for i in range(16)]
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*sixteen))
    fifteen = [skill(f"Skill {i}") for i in range(15)]
    assert len(RoadmapOutput.model_validate(roadmap(*fifteen)).skills) == 15


def test_roadmap_output_rejects_empty_or_overlong_names():
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*VALID[:4], skill("   ")))
    with pytest.raises(ValidationError):
        RoadmapOutput.model_validate(roadmap(*VALID[:4], skill("x" * 201)))
