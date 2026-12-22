import pytest
from pydantic import ValidationError

from app.ai.outputs import CardsOutput


def cards(count, **override):
    return {
        "cards": [{"front": f"Term {i}", "back": f"Meaning {i}", **override} for i in range(count)]
    }


@pytest.mark.parametrize("count", [8, 10, 12])
def test_8_to_12_cards_are_accepted(count):
    assert len(CardsOutput.model_validate(cards(count)).cards) == count


@pytest.mark.parametrize("count", [0, 7, 13])
def test_other_counts_are_rejected(count):
    with pytest.raises(ValidationError):
        CardsOutput.model_validate(cards(count))


def test_front_and_back_are_trimmed_and_must_not_be_empty():
    ok = CardsOutput.model_validate(cards(8, back="  padded  "))
    assert ok.cards[0].back == "padded"
    for bad in ("", "   ", "x" * 301):
        with pytest.raises(ValidationError):
            CardsOutput.model_validate(cards(8, back=bad))


def test_two_cards_with_the_same_front_are_rejected():
    data = cards(8)
    data["cards"][3]["front"] = " TERM 0 "
    with pytest.raises(ValidationError):
        CardsOutput.model_validate(data)
