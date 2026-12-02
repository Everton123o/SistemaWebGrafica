"""Correct the default unit reference for banner services."""

from alembic import op
import sqlalchemy as sa

revision = "b0c1d2e3f4a5"
down_revision = "a9b0c1d2e3f4"
branch_labels = None
depends_on = None


def upgrade():
    services = sa.table(
        "services",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("category", sa.String),
        sa.column("unit", sa.String),
    )
    op.execute(
        services.update()
        .where(
            sa.func.lower(services.c.name).like("%banner%"),
            services.c.category == "Banners & Lonas",
            services.c.unit == "500 unidades",
        )
        .values(unit="1 unidade")
    )


def downgrade():
    services = sa.table(
        "services",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("category", sa.String),
        sa.column("unit", sa.String),
    )
    op.execute(
        services.update()
        .where(
            sa.func.lower(services.c.name).like("%banner%"),
            services.c.category == "Banners & Lonas",
            services.c.unit == "1 unidade",
        )
        .values(unit="500 unidades")
    )
