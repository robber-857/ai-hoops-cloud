from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ExerciseActivityAlias(Base):
    """A verified label maps to a reference, never to a player's calorie value."""

    __tablename__ = "exercise_activity_aliases"

    name_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    activity_code: Mapped[str] = mapped_column(String(80))
    reference_code: Mapped[str] = mapped_column(String(5))
    reference_url: Mapped[str] = mapped_column(String(256))
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
