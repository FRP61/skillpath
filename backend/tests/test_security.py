from uuid import uuid4

from app.security import read_user_id, sign_user_id


def test_signed_value_round_trips():
    user_id = uuid4()
    assert read_user_id(sign_user_id(user_id, "secret"), "secret") == user_id


def test_value_signed_with_another_secret_is_rejected():
    assert read_user_id(sign_user_id(uuid4(), "secret"), "other-secret") is None


def test_tampered_or_malformed_values_are_rejected():
    user_id = uuid4()
    value = sign_user_id(user_id, "secret")
    forged = value.replace(str(user_id), str(uuid4()))
    for bad in [forged, value + "0", "", "no-dot", "not-a-uuid.abc", f"{user_id}.", f"{user_id}.é"]:
        assert read_user_id(bad, "secret") is None
