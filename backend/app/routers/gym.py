from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.gym_session import GymSession
from app.models.user import User
from app.schemas.gym_session import GymSessionResponse, GymWeeklyStats
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/gym", tags=["Gym Sessions"])


def as_utc(value: datetime) -> datetime:
    """Some databases (e.g. SQLite) return datetimes without a timezone."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def get_open_session(user: User, db: Session) -> GymSession | None:
    return (
        db.query(GymSession)
        .filter(GymSession.user_id == user.id, GymSession.check_out.is_(None))
        .order_by(GymSession.check_in.desc())
        .first()
    )


@router.post("/check-in", response_model=GymSessionResponse, status_code=status.HTTP_201_CREATED)
def check_in(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Start a gym session. Only one open session per user."""
    if get_open_session(current_user, db):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You are already checked in")

    session = GymSession(user_id=current_user.id, check_in=datetime.now(timezone.utc))
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.post("/check-out", response_model=GymSessionResponse)
def check_out(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """End the open gym session and calculate its duration in minutes."""
    session = get_open_session(current_user, db)
    if session is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You are not checked in")

    now = datetime.now(timezone.utc)
    session.check_out = now
    session.duration = int((now - as_utc(session.check_in)).total_seconds() // 60)

    db.commit()
    db.refresh(session)
    return session


@router.get("/current", response_model=GymSessionResponse | None)
def current_session(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """The open session, or null if the user is not at the gym."""
    return get_open_session(current_user, db)


@router.get("/history", response_model=list[GymSessionResponse])
def gym_history(
    limit: int = Query(default=30, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """The logged-in user's gym sessions, newest first."""
    return (
        db.query(GymSession)
        .filter(GymSession.user_id == current_user.id)
        .order_by(GymSession.check_in.desc())
        .limit(limit)
        .all()
    )


@router.get("/weekly", response_model=GymWeeklyStats)
def weekly_stats(
    tz_offset: int = Query(
        default=0,
        ge=-840,
        le=840,
        description="Minutes behind UTC, as JavaScript's Date.getTimezoneOffset() gives (e.g. -60 for UTC+1). Default: UTC.",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Number of gym sessions and minutes this week (Monday to now, in the user's time zone)."""
    shift = timedelta(minutes=tz_offset)
    local_today = (datetime.now(timezone.utc) - shift).date()
    week_start: date = local_today - timedelta(days=local_today.weekday())
    start = datetime.combine(week_start, time.min, tzinfo=timezone.utc) + shift

    sessions = (
        db.query(GymSession)
        .filter(GymSession.user_id == current_user.id, GymSession.check_in >= start)
        .all()
    )
    return GymWeeklyStats(
        week_start=week_start,
        sessions=len(sessions),
        total_minutes=sum(s.duration or 0 for s in sessions),
    )


# TEMPORARY: one-off import of past sessions. Remove again after use.
@router.post("/backfill", response_model=GymSessionResponse, status_code=status.HTTP_201_CREATED)
def backfill_session(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add a finished past session for the logged-in user (check_in and check_out as ISO timestamps)."""
    try:
        check_in = as_utc(datetime.fromisoformat(str(body["check_in"]).replace("Z", "+00:00")))
        check_out = as_utc(datetime.fromisoformat(str(body["check_out"]).replace("Z", "+00:00")))
    except (KeyError, ValueError):
        raise HTTPException(status_code=422, detail="check_in and check_out must be ISO timestamps")
    if check_out <= check_in or check_out - check_in > timedelta(hours=24) or check_out > datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Invalid session times")
    existing = (
        db.query(GymSession)
        .filter(GymSession.user_id == current_user.id, GymSession.check_in == check_in)
        .first()
    )
    if existing:
        return existing  # already imported
    session = GymSession(
        user_id=current_user.id,
        check_in=check_in,
        check_out=check_out,
        duration=int((check_out - check_in).total_seconds() // 60),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session
