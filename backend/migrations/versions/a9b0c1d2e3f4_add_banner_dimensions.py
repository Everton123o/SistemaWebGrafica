"""Add dimensions and piece quantity to banner service requirements."""

from alembic import op
import sqlalchemy as sa

revision = "a9b0c1d2e3f4"
down_revision = "f8a9b0c1d2e3"
branch_labels = None
depends_on = None

DEFAULT_WIDTH = {"label": "Largura (cm)", "type": "number", "default": "60", "min": 20, "max": 300}
DEFAULT_HEIGHT = {"label": "Altura (cm)", "type": "number", "default": "90", "min": 20, "max": 500}
DEFAULT_QUANTITY = {
    "label": "Quantidade de peças", "type": "select",
    "options": ["1", "2", "3", "5", "10"], "default": "1",
}
OLD_QUANTITY_OPTIONS = ["100", "250", "500", "1000"]


def upgrade():
    services = sa.table(
        "services",
        sa.column("id", sa.Integer),
        sa.column("category", sa.String),
        sa.column("name", sa.String),
        sa.column("requirements", sa.JSON),
    )
    connection = op.get_bind()
    rows = connection.execute(
        sa.select(services.c.id, services.c.requirements).where(
            services.c.category.in_(["Banners & Lonas", "Comunicação Visual"])
        )
    ).mappings()
    for row in rows:
        requirements = dict(row["requirements"] or {})
        requirements.setdefault("largura", DEFAULT_WIDTH)
        requirements.setdefault("altura", DEFAULT_HEIGHT)
        quantity = requirements.get("quantidade") or {}
        if quantity.get("options") == OLD_QUANTITY_OPTIONS and quantity.get("default") == "500":
            requirements["quantidade"] = DEFAULT_QUANTITY
        connection.execute(
            services.update().where(services.c.id == row["id"]).values(requirements=requirements)
        )


def downgrade():
    services = sa.table(
        "services",
        sa.column("id", sa.Integer),
        sa.column("category", sa.String),
        sa.column("requirements", sa.JSON),
    )
    connection = op.get_bind()
    rows = connection.execute(
        sa.select(services.c.id, services.c.requirements).where(
            services.c.category.in_(["Banners & Lonas", "Comunicação Visual"])
        )
    ).mappings()
    for row in rows:
        requirements = dict(row["requirements"] or {})
        if requirements.get("largura") == DEFAULT_WIDTH:
            requirements.pop("largura")
        if requirements.get("altura") == DEFAULT_HEIGHT:
            requirements.pop("altura")
        if requirements.get("quantidade") == DEFAULT_QUANTITY:
            requirements["quantidade"] = {
                "label": "Quantidade", "type": "select",
                "options": OLD_QUANTITY_OPTIONS, "default": "500",
            }
        connection.execute(
            services.update().where(services.c.id == row["id"]).values(requirements=requirements)
        )
