from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer

from app.database import Base

DEFAULT_WEEKLY_WORKOUTS = 3
DEFAULT_DAILY_WATER_ML = 2500


def utc_now():
    return datetime.now(timezone.utc)


class UserGoals(Base):
    """A user's targets: workouts per week, water per day and target body weight."""

    __tablename__ = "user_goals"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    weekly_workouts = Column(Integer, nullable=False, default=DEFAULT_WEEKLY_WORKOUTS)
    daily_water_ml = Column(Integer, nullable=False, default=DEFAULT_DAILY_WATER_ML)
    target_weight_kg = Column(Float, nullable=True)  # empty = no weight goal
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)
