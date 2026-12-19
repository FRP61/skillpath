import hashlib
import hmac
from uuid import UUID


def _signature(user_id: str, secret: str) -> str:
    return hmac.new(secret.encode(), user_id.encode(), hashlib.sha256).hexdigest()


def sign_user_id(user_id: UUID, secret: str) -> str:
    return f"{user_id}.{_signature(str(user_id), secret)}"


def read_user_id(value: str, secret: str) -> UUID | None:
    """Return the user id if the signature is valid, otherwise None."""
    raw_id, _, signature = value.partition(".")
    # Compare bytes: compare_digest raises TypeError on non-ASCII str, which would be a 500.
    if not hmac.compare_digest(signature.encode(), _signature(raw_id, secret).encode()):
        return None
    try:
        return UUID(raw_id)
    except ValueError:
        return None
