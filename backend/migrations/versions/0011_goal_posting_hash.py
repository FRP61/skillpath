"""a goal remembers which job posting it was made from, as a hash

Revision ID: 0011
Revises: 0010
"""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"


def upgrade() -> None:
    op.add_column("goals", sa.Column("posting_hash", sa.String(64), nullable=True))


def downgrade() -> None:
    op.drop_column("goals", "posting_hash")
