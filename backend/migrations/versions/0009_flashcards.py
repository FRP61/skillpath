"""flashcards and card reviews

Revision ID: 0009
Revises: 0008
"""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"


def upgrade() -> None:
    op.create_table(
        "flashcards",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "skill_id", sa.Uuid(), sa.ForeignKey("skills.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("front", sa.String(300), nullable=False),
        sa.Column("back", sa.String(300), nullable=False),
        sa.UniqueConstraint("skill_id", "position"),
    )
    op.create_table(
        "card_reviews",
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column(
            "card_id",
            sa.Uuid(),
            sa.ForeignKey("flashcards.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("box", sa.Integer(), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("card_reviews")
    op.drop_table("flashcards")
