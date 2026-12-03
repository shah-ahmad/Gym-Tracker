from pydantic import BaseModel, ConfigDict, Field


class GoalsResponse(BaseModel):
    weekly_workouts: int
    daily_water_ml: int
    target_weight_kg: float | None

    model_config = ConfigDict(from_attributes=True)


class GoalsUpdate(BaseModel):
    """Only the fields sent are changed. target_weight_kg: null removes the weight goal."""

    weekly_workouts: int | None = Field(default=None, ge=1, le=14)
    daily_water_ml: int | None = Field(default=None, ge=500, le=10000)
    target_weight_kg: float | None = Field(default=None, ge=20, le=500)
