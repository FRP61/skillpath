"""a video chosen although none matches the skill is marked "nearest"

Revision ID: 0014
Revises: 0013
"""

from alembic import op

revision = "0014"
down_revision = "0013"

NAME = "skill_videos_chosen_by_check"


def upgrade() -> None:
    op.execute(f"alter table skill_videos drop constraint if exists {NAME}")
    op.create_check_constraint(NAME, "skill_videos", "chosen_by in ('ai', 'nearest', 'user')")


def downgrade() -> None:
    op.execute("update skill_videos set chosen_by = 'ai' where chosen_by = 'nearest'")
    op.execute(f"alter table skill_videos drop constraint if exists {NAME}")
    op.create_check_constraint(NAME, "skill_videos", "chosen_by in ('ai', 'user')")
