"""Store material costs and predefined variants for each service."""

from alembic import op
import sqlalchemy as sa

revision = "c1d2e3f4a5b6"
down_revision = "b0c1d2e3f4a5"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("services", sa.Column("pricing", sa.JSON(), nullable=True))
    op.execute("UPDATE services SET pricing = '{}' WHERE pricing IS NULL")
    op.alter_column("services", "pricing", existing_type=sa.JSON(), nullable=False)


def downgrade():
    op.drop_column("services", "pricing")
