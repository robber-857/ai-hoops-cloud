"""Share web-verified exercise name mappings between coaches."""

from hashlib import sha256

from alembic import op
import sqlalchemy as sa

revision = "20261219_0018"
down_revision = "20261123_0017"
branch_labels = None
depends_on = None


def upgrade():
    aliases = op.create_table(
        "exercise_activity_aliases",
        sa.Column("name_hash", sa.String(64), primary_key=True),
        sa.Column("activity_code", sa.String(80), nullable=False),
        sa.Column("reference_code", sa.String(5), nullable=False),
        sa.Column("reference_url", sa.String(256), nullable=False),
        sa.Column("verified_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    # Two synthetic exercise names verified in the 2026-12-19 production checks.
    op.bulk_insert(aliases, [
        dict(name_hash=sha256(name.encode()).hexdigest(), activity_code=code, reference_code=ref,
             reference_url="https://pacompendium.com/conditioning-exercise/")
        for name, code, ref in (
            ("twohandedkettlebellswings", "kettlebell_swings", "02058"),
            ("dumbbellturkishgetup", "dumbbells", "02054"),
        )
    ])


def downgrade():
    op.drop_table("exercise_activity_aliases")
