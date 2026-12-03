from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.exercise import Exercise
from app.models.user import User
from app.models.workout import STATUS_COMPLETED, Workout, WorkoutExercise, WorkoutSet
from app.schemas.workout import (
    WorkoutComplete,
    WorkoutCreate,
    WorkoutExerciseCreate,
    WorkoutExerciseResponse,
    WorkoutExerciseUpdate,
    WorkoutResponse,
    WorkoutStatus,
    WorkoutSummary,
    WorkoutUpdate,
)
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/workouts", tags=["Workouts"])


# ---------- helpers ----------

def get_owned_workout(workout_id: int, user: User, db: Session) -> Workout:
    """Return the workout only if it belongs to the user.

    Another user's workout gives 404 (not 403), so nobody can find out
    which ids exist.
    """
    workout = (
        db.query(Workout)
        .filter(Workout.id == workout_id, Workout.user_id == user.id)
        .first()
    )
    if workout is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout not found")
    return workout


def get_workout_exercise(workout: Workout, item_id: int) -> WorkoutExercise:
    for item in workout.exercises:
        if item.id == item_id:
            return item
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise entry not found in this workout")


def ensure_exercise_exists(exercise_id: int, db: Session) -> None:
    if db.get(Exercise, exercise_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Exercise {exercise_id} not found",
        )


def apply_set_details(item: WorkoutExercise, details) -> None:
    """Store individual sets and keep sets/reps/weight as a summary:
    number of sets and the top set (heaviest weight, then most reps)."""
    item.set_details = [
        WorkoutSet(position=i, reps=d.reps, weight=d.weight) for i, d in enumerate(details, start=1)
    ]
    top = max(details, key=lambda d: (d.weight, d.reps))
    item.sets, item.reps, item.weight = len(details), top.reps, top.weight


def build_item(item_in: WorkoutExerciseCreate, **extra) -> WorkoutExercise:
    if item_in.set_details:
        item = WorkoutExercise(exercise_id=item_in.exercise_id, **extra)
        apply_set_details(item, item_in.set_details)
        return item
    return WorkoutExercise(**item_in.model_dump(exclude={"set_details"}), **extra)


def to_summary(workout: Workout) -> WorkoutSummary:
    return WorkoutSummary(
        id=workout.id,
        name=workout.name,
        date=workout.date,
        duration=workout.duration,
        status=workout.status,
        exercise_count=len(workout.exercises),
        total_volume=sum(e.volume for e in workout.exercises),
    )


# ---------- workouts CRUD ----------

@router.get("", response_model=list[WorkoutResponse])
def list_workouts(
    status_filter: WorkoutStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """The logged-in user's workouts, newest first."""
    query = db.query(Workout).filter(Workout.user_id == current_user.id)
    if status_filter:
        query = query.filter(Workout.status == status_filter)
    return (
        query.order_by(Workout.date.desc(), Workout.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


# Must stay above "/{workout_id}" so "history" is not read as an id
@router.get("/history", response_model=list[WorkoutSummary])
def workout_history(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Completed workouts of the logged-in user, most recent first (page with offset)."""
    workouts = (
        db.query(Workout)
        .filter(Workout.user_id == current_user.id, Workout.status == STATUS_COMPLETED)
        .order_by(Workout.date.desc(), Workout.completed_at.desc(), Workout.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [to_summary(w) for w in workouts]


@router.post("", response_model=WorkoutResponse, status_code=status.HTTP_201_CREATED)
def create_workout(
    workout_in: WorkoutCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a workout, optionally with a first list of exercises."""
    for item in workout_in.exercises:
        ensure_exercise_exists(item.exercise_id, db)

    data = workout_in.model_dump(exclude={"exercises"}, exclude_none=True)  # no date -> today
    workout = Workout(**data, user_id=current_user.id)
    workout.exercises = [build_item(item) for item in workout_in.exercises]

    db.add(workout)
    db.commit()
    db.refresh(workout)
    return workout


@router.get("/{workout_id}", response_model=WorkoutResponse)
def read_workout(
    workout_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_owned_workout(workout_id, current_user, db)


@router.put("/{workout_id}", response_model=WorkoutResponse)
def update_workout(
    workout_id: int,
    workout_in: WorkoutUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change name, date, duration and/or status. Only sent fields are changed."""
    workout = get_owned_workout(workout_id, current_user, db)
    changes = workout_in.model_dump(exclude_unset=True)

    if "name" in changes and changes["name"] is None:
        raise HTTPException(status_code=422, detail="name cannot be null")
    if "date" in changes and changes["date"] is None:
        raise HTTPException(status_code=422, detail="date cannot be null")
    if "status" in changes:
        if changes["status"] is None:
            raise HTTPException(status_code=422, detail="status cannot be null")
        if changes["status"] == STATUS_COMPLETED and workout.status != STATUS_COMPLETED:
            workout.completed_at = datetime.now(timezone.utc)
        elif changes["status"] != STATUS_COMPLETED:
            workout.completed_at = None

    for field, value in changes.items():
        setattr(workout, field, value)

    db.commit()
    db.refresh(workout)
    return workout


@router.delete("/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout(
    workout_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    workout = get_owned_workout(workout_id, current_user, db)
    db.delete(workout)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- exercises inside a workout ----------

@router.post(
    "/{workout_id}/exercises",
    response_model=WorkoutExerciseResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_exercise_to_workout(
    workout_id: int,
    item_in: WorkoutExerciseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add an exercise with sets, reps and weight to a workout."""
    workout = get_owned_workout(workout_id, current_user, db)
    ensure_exercise_exists(item_in.exercise_id, db)

    item = build_item(item_in, workout_id=workout.id)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/{workout_id}/exercises/{item_id}", response_model=WorkoutExerciseResponse)
def update_workout_exercise(
    workout_id: int,
    item_id: int,
    item_in: WorkoutExerciseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change sets, reps and/or weight of one exercise in a workout, or its individual sets."""
    workout = get_owned_workout(workout_id, current_user, db)
    item = get_workout_exercise(workout, item_id)
    changes = item_in.model_dump(exclude_unset=True)

    if "set_details" in changes:
        if item_in.set_details:
            apply_set_details(item, item_in.set_details)
            changes = {}  # the summary comes from the sets
        else:
            item.set_details = []  # back to simple sets
            changes.pop("set_details")
    elif changes:
        item.set_details = []  # simple sets/reps/weight sent: the old individual sets no longer apply

    for field, value in changes.items():
        if value is None:
            raise HTTPException(status_code=422, detail=f"{field} cannot be null")
        setattr(item, field, value)

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{workout_id}/exercises/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_workout_exercise(
    workout_id: int,
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    workout = get_owned_workout(workout_id, current_user, db)
    item = get_workout_exercise(workout, item_id)
    workout.exercises.remove(item)  # delete-orphan removes the row
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- complete ----------

@router.post("/{workout_id}/complete", response_model=WorkoutResponse)
def complete_workout(
    workout_id: int,
    body: WorkoutComplete | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mark a workout as completed. Optionally send the duration in minutes."""
    workout = get_owned_workout(workout_id, current_user, db)
    if workout.status == STATUS_COMPLETED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Workout is already completed")

    workout.status = STATUS_COMPLETED
    workout.completed_at = datetime.now(timezone.utc)
    if body is not None and body.duration is not None:
        workout.duration = body.duration

    db.commit()
    db.refresh(workout)
    return workout
