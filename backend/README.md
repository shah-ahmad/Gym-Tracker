# Gym Tracker – Backend (FastAPI)

Backend API for Gym Tracker: user registration, login with JWT, and profile.

## Tech stack
- Python 3.12, FastAPI, SQLAlchemy, PostgreSQL
- Password hashing: passlib with bcrypt
- Auth: JWT (HS256)

## Requirements
- Python 3.12+
- PostgreSQL running locally, with a database called `gymtracker`

## Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env      # then edit .env with your own values
```

## Run
```powershell
uvicorn app.main:app --reload
```
Open http://127.0.0.1:8000/docs (Swagger UI).
Tables are created automatically on first start.

## Environment variables (`backend/.env`)
| Variable | Example | Meaning |
|---|---|---|
| DATABASE_URL | postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/gymtracker | How to connect to PostgreSQL: user, password, host, port, database |
| SECRET_KEY | output of `python -c "import secrets; print(secrets.token_hex(32))"` | Signs the JWT tokens. Keep it secret; anyone with it can forge tokens |
| ALGORITHM | HS256 | Algorithm used to sign the tokens |
| ACCESS_TOKEN_EXPIRE_MINUTES | 60 | How long a login token stays valid |

⚠️ Never commit `.env`. Only `.env.example` (with fake values) is in Git.

## Authentication endpoints
| Method | Path | Auth | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | /api/auth/register | – | email, password, first_name, last_name | 201 + user (no password) | 400 email taken, 422 invalid input |
| POST | /api/auth/login | – | email, password | 200 + `access_token` | 401 wrong email or password, 422 invalid input |
| GET | /api/users/me | Bearer token | – | 200 + your profile | 401/403 missing, invalid or expired token |
| PUT | /api/users/me | Bearer token | first_name and/or last_name (both optional) | 200 + updated profile | 401/403 no valid token, 422 empty name |

## Using the token
1. Call `POST /api/auth/login` and copy `access_token` from the response.
2. In Swagger, click **Authorize** 🔓, paste the token, click Authorize. Locked 🔒 endpoints now work.
3. From the frontend: send the header `Authorization: Bearer <token>`.

## For other backend developers
To protect a route, add the dependency:
```python
from app.utils.dependencies import get_current_user
current_user: User = Depends(get_current_user)
```

---

# Workout Backend (Person 2)

Workouts, exercises, workout history and gym check-in/check-out.
Every endpoint below needs the `Authorization: Bearer <token>` header, and a
user only ever sees their own data.

## Files
| Part | Files |
|---|---|
| Models | `app/models/exercise.py`, `app/models/workout.py` (Workout + WorkoutExercise), `app/models/gym_session.py` |
| Schemas | `app/schemas/exercise.py`, `app/schemas/workout.py`, `app/schemas/gym_session.py` |
| Routers | `app/routers/exercises.py`, `app/routers/workouts.py`, `app/routers/gym.py` |
| Seed data | `app/seed.py` (runs automatically on server start, only adds what is missing) |
| Tests | `tests/` |

## Database tables
| Table | Columns |
|---|---|
| exercises | id, name (unique), muscle_group |
| workouts | id, user_id → users, name, date, duration (minutes), status (`planned` / `completed`), created_at, completed_at |
| workout_exercises | id, workout_id → workouts, exercise_id → exercises, sets, reps, weight (kg) |
| workout_sets | id, workout_exercise_id → workout_exercises, position, reps, weight (kg). Only filled when the sets of an exercise differ |
| user_goals | user_id → users (primary key), weekly_workouts, daily_water_ml, target_weight_kg (empty = none), updated_at |
| gym_sessions | id, user_id → users, check_in, check_out, duration (minutes) |

Deleting a workout also deletes its workout_exercises and workout_sets rows.

New tables are created automatically on start (`create_all`), so existing
databases need no migration: no column was added to an existing table.

## Endpoints

### Exercises
| Method | Path | Body / query | Success | Errors |
|---|---|---|---|---|
| GET | /api/exercises | `?muscle_group=chest` `?search=curl` (optional) | 200 list | 401 |
| POST | /api/exercises | name, muscle_group | 201 exercise | 400 already exists, 422 |

### Workouts
| Method | Path | Body / query | Success | Errors |
|---|---|---|---|---|
| GET | /api/workouts | `?status=planned\|completed` `?limit=50` `?offset=0` | 200 list (newest first) | 401, 422 |
| POST | /api/workouts | name, date?, duration?, exercises? | 201 workout | 404 unknown exercise, 422 |
| GET | /api/workouts/history | `?limit=20` (max 100) `?offset=0` | 200 completed workouts (summary) | 401 |
| GET | /api/workouts/{id} | – | 200 workout | 404 |
| PUT | /api/workouts/{id} | any of name, date, duration, status | 200 workout | 404, 422 |
| DELETE | /api/workouts/{id} | – | 204 | 404 |
| POST | /api/workouts/{id}/exercises | exercise_id + (sets, reps, weight?) **or** set_details | 201 entry | 404 workout/exercise, 422 |
| PUT | /api/workouts/{id}/exercises/{entry_id} | any of sets, reps, weight, or set_details | 200 entry | 404, 422 |
| DELETE | /api/workouts/{id}/exercises/{entry_id} | – | 204 | 404 |
| POST | /api/workouts/{id}/complete | `{"duration": 55}` (optional body) | 200 workout | 400 already completed, 404 |

### Gym sessions
| Method | Path | Success | Errors |
|---|---|---|---|
| POST | /api/gym/check-in | 201 open session | 400 already checked in |
| POST | /api/gym/check-out | 200 session with duration | 400 not checked in |
| GET | /api/gym/current | 200 open session or `null` | 401 |
| GET | /api/gym/history | 200 list (newest first), `?limit=30` | 401 |
| GET | /api/gym/weekly | 200 `{week_start, sessions, total_minutes}`; `?tz_offset=-60` counts the week in the user's time zone (JavaScript `getTimezoneOffset()`, default 0 = UTC) | 401, 422 |

### Individual sets
When every set is the same, send `sets`, `reps` and `weight` as before. When they
differ (warm-up, top set, reps dropping), send `set_details` instead:
```json
{"exercise_id": 1, "set_details": [{"reps": 8, "weight": 100}, {"reps": 7, "weight": 100}, {"reps": 10, "weight": 80}]}
```
The response then has `sets: 3` and the top set (heaviest, then most reps) in
`reps` / `weight`, so older clients still show something sensible. Every
workout exercise also returns `set_details` (empty for simple sets) and
`volume` (total kg, from the individual sets when there are any); workout
history uses the same volume. In `PUT`, `set_details: []` goes back to simple
sets, and sending only `sets` / `reps` / `weight` also drops the individual sets.

### Goals
| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | /api/goals | – | 200 `{weekly_workouts, daily_water_ml, target_weight_kg}` (defaults 3, 2500, null until saved) | 401 |
| PUT | /api/goals | any of weekly_workouts (1–14), daily_water_ml (500–10000), target_weight_kg (20–500, or null to remove) | 200 goals | 401, 422 |

**Ownership:** asking for another user's workout or entry returns **404**
(not 403), so nobody can find out which ids exist.

## Example requests / responses

Create a workout with exercises:
```http
POST /api/workouts
{
  "name": "Push Day",
  "date": "2026-11-23",
  "exercises": [
    {"exercise_id": 1, "sets": 4, "reps": 8, "weight": 60},
    {"exercise_id": 13, "sets": 3, "reps": 10, "weight": 30}
  ]
}
```
```json
201 Created
{
  "id": 7,
  "user_id": 1,
  "name": "Push Day",
  "date": "2026-11-23",
  "duration": null,
  "status": "planned",
  "created_at": "2026-11-23T16:10:02.123Z",
  "completed_at": null,
  "exercises": [
    {"id": 15, "workout_id": 7, "exercise_id": 1, "sets": 4, "reps": 8, "weight": 60.0,
     "exercise": {"id": 1, "name": "Bench Press", "muscle_group": "chest"}}
  ]
}
```

Add one exercise later:
```http
POST /api/workouts/7/exercises
{"exercise_id": 14, "sets": 3, "reps": 12, "weight": 8}
```

Complete it:
```http
POST /api/workouts/7/complete
{"duration": 55}
```

History:
```json
GET /api/workouts/history
[
  {"id": 7, "name": "Push Day", "date": "2026-11-23", "duration": 55,
   "status": "completed", "exercise_count": 3, "total_volume": 3216.0}
]
```
`total_volume` = sum of sets × reps × weight.

Gym check-out:
```json
POST /api/gym/check-out
{"id": 3, "user_id": 1, "check_in": "2026-11-23T15:00:00Z",
 "check_out": "2026-11-23T16:15:00Z", "duration": 75}
```

## Seed exercises
142 exercises in chest, back, shoulders, arms, legs, core and cardio, for example
Bench Press, Pull-Up, Squat, Deadlift, Hip Thrust, Face Pull, Hanging Leg Raise,
Running. The full list is in `app/seed.py`. Seeding runs on every start and only
adds names that are missing (case-insensitive), so existing databases get the
new exercises without duplicates.

### Water and weight
| Method | Path | Body / query | Success | Errors |
|---|---|---|---|---|
| POST | /api/water | amount_ml, date? | 201 entry | 422 |
| GET | /api/water/today | – | 200 { date, total_ml, entries } | 401 |
| GET | /api/water/history | `?days=7` (1–90) | 200 list of { date, total_ml } | 401, 422 |
| DELETE | /api/water/{id} | – | 204 | 404 not yours or not found |
| POST | /api/weight | weight_kg, date? (one per day, again = update) | 201 new / 200 updated | 422 |
| GET | /api/weight/history | `?days=30` (1–365) | 200 list (newest first) | 401, 422 |
| DELETE | /api/weight/{id} | – | 204 | 404 not yours or not found |

## Running the tests
The tests use a temporary SQLite file, so PostgreSQL is not needed:
```powershell
cd backend
pip install -r requirements-dev.txt
pytest
```
