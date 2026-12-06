import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.exercise import ExerciseResponse

WorkoutStatus = Literal["planned", "completed"]


# ---------- Workout exercises (sets / reps / weight) ----------

class SetDetail(BaseModel):
    """One set: reps and weight (kg, 0 = bodyweight)."""

    reps: int = Field(gt=0, le=1000)
    weight: float = Field(default=0, ge=0, le=1000)


class SetDetailResponse(SetDetail):
    model_config = ConfigDict(from_attributes=True)


class WorkoutExerciseCreate(BaseModel):
    """Either sets + reps (+ weight) when every set is the same, or set_details
    for sets that differ. With set_details, sets/reps/weight are worked out."""

    exercise_id: int
    sets: int | None = Field(default=None, gt=0, le=100)
    reps: int | None = Field(default=None, gt=0, le=1000)
    weight: float = Field(default=0, ge=0, le=1000)  # kg, 0 = bodyweight
    set_details: list[SetDetail] | None = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def sets_or_details(self):
        if not self.set_details and (self.sets is None or self.reps is None):
            raise ValueError("Send sets and reps, or a non-empty set_details list")
        return self


class WorkoutExerciseUpdate(BaseModel):
    """Only sent fields change. set_details replaces every set ([] or null goes back
    to simple sets). Changing sets/reps/weight without set_details also goes back to
    simple sets."""

    sets: int | None = Field(default=None, gt=0, le=100)
    reps: int | None = Field(default=None, gt=0, le=1000)
    weight: float | None = Field(default=None, ge=0, le=1000)
    set_details: list[SetDetail] | None = Field(default=None, max_length=100)


class WorkoutExerciseResponse(BaseModel):
    id: int
    workout_id: int
    exercise_id: int
    sets: int
    reps: int
    weight: float
    set_details: list[SetDetailResponse] = []  # empty when every set is the same
    volume: float  # sets x reps x weight, from set_details when there are any
    exercise: ExerciseResponse

    model_config = ConfigDict(from_attributes=True)


# ---------- Workouts ----------

class WorkoutCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    date: dt.date | None = None  # empty -> today
    duration: int | None = Field(default=None, ge=0, le=1440)  # minutes
    exercises: list[WorkoutExerciseCreate] = []  # optional, can be added later


class WorkoutUpdate(BaseModel):
    """Every field is optional: only the fields sent are changed."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    date: dt.date | None = None
    duration: int | None = Field(default=None, ge=0, le=1440)
    status: WorkoutStatus | None = None


class WorkoutComplete(BaseModel):
    duration: int | None = Field(default=None, ge=0, le=1440)  # minutes


class WorkoutResponse(BaseModel):
    id: int
    user_id: int
    name: str
    date: dt.date
    duration: int | None
    status: WorkoutStatus
    created_at: dt.datetime
    completed_at: dt.datetime | None
    exercises: list[WorkoutExerciseResponse]

    model_config = ConfigDict(from_attributes=True)


class WorkoutSummary(BaseModel):
    """Short version for lists and history (no exercise details)."""

    id: int
    name: str
    date: dt.date
    duration: int | None
    status: WorkoutStatus
    exercise_count: int
    total_volume: float  # sum of sets * reps * weight (kg)
