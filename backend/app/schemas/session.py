from uuid import UUID

from pydantic import BaseModel


class SessionResponse(BaseModel):
    user_id: UUID
