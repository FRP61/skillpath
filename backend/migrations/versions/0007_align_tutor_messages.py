"""align tutor_messages with the final model

An earlier draft of migration 0004 stored the question text in tutor_messages and had a different
index. Databases that already ran that draft (Neon) keep that shape, because an applied migration
is never rerun. These statements bring any database to the final shape and do nothing on a fresh
one.

Revision ID: 0007
Revises: 0006
"""

from alembic import op

revision = "0007"
down_revision = "0006"

STATEMENTS = (
    "ALTER TABLE tutor_messages DROP COLUMN IF EXISTS question",
    "DROP INDEX IF EXISTS ix_tutor_messages_user_id",
    "CREATE INDEX IF NOT EXISTS ix_tutor_messages_user_created "
    "ON tutor_messages (user_id, created_at)",
    "CREATE INDEX IF NOT EXISTS ix_tutor_messages_skill_id ON tutor_messages (skill_id)",
)


def upgrade() -> None:
    for statement in STATEMENTS:
        op.execute(statement)


def downgrade() -> None:
    pass  # the question text was dropped on purpose; there is nothing to restore
