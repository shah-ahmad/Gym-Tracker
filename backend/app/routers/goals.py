from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.goals import DEFAULT_DAILY_WATER_ML, DEFAULT_WEEKLY_WORKOUTS, UserGoals
from app.models.user import User
from app.schemas.goals import GoalsResponse, GoalsUpdate
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/goals", tags=["Goals"])


@router.get("", response_model=GoalsResponse)
def read_goals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """The user's goals, or the defaults if none were saved yet."""
    goals = db.get(UserGoals, current_user.id)
    if goals is None:
        return GoalsResponse(
            weekly_workouts=DEFAULT_WEEKLY_WORKOUTS,
            daily_water_ml=DEFAULT_DAILY_WATER_ML,
            target_weight_kg=None,
        )
    return goals


@router.put("", response_model=GoalsResponse)
def update_goals(
    goals_in: GoalsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change any of the goals. Only sent fields change; target_weight_kg: null removes it."""
    goals = db.get(UserGoals, current_user.id)
    if goals is None:
        goals = UserGoals(
            user_id=current_user.id,
            weekly_workouts=DEFAULT_WEEKLY_WORKOUTS,
            daily_water_ml=DEFAULT_DAILY_WATER_ML,
        )
        db.add(goals)

    changes = goals_in.model_dump(exclude_unset=True)
    for field in ("weekly_workouts", "daily_water_ml"):
        if field in changes and changes[field] is None:
            changes.pop(field)  # null is only meaningful for the weight goal
    for field, value in changes.items():
        setattr(goals, field, value)

    db.commit()
    db.refresh(goals)
    return goals
