"""Add order payment state."""

from alembic import op
import sqlalchemy as sa

revision = "e7f8a9b0c1d2"
down_revision = "d1e2f3a4b5c6"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("orders", sa.Column("payment", sa.JSON(), nullable=True))
    op.execute("UPDATE orders SET payment = '{}' WHERE payment IS NULL")
    op.alter_column("orders", "payment", existing_type=sa.JSON(), nullable=False)


def downgrade():
    op.drop_column("orders", "payment")
