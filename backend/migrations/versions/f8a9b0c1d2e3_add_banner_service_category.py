"""Give banners their own service category."""

from alembic import op

revision = "f8a9b0c1d2e3"
down_revision = "e7f8a9b0c1d2"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "UPDATE services SET category = 'Banners & Lonas' "
        "WHERE LOWER(name) LIKE '%banner%' AND category = 'Cartão de Visita'"
    )


def downgrade():
    op.execute(
        "UPDATE services SET category = 'Cartão de Visita' "
        "WHERE LOWER(name) LIKE '%banner%' AND category = 'Banners & Lonas'"
    )
