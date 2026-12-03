# Backend tests: Person 1 (authentication)

Author: Nguyen Ha Tri Dung · Branch: `test/auth-unit-tests`

## How to run

```powershell
cd backend
pip install -r requirements-dev.txt
pytest -v
```

The tests use a temporary SQLite database (set up in `conftest.py`), so the real PostgreSQL database is never touched.

## 1. Unit tests: `test_security.py` (12 tests)

These call the functions in `app/utils/security.py` directly, with no server and no database.

| Area | What is checked |
|---|---|
| Password hashing | The hash is never the plain password; it is a bcrypt hash (`$2...`); hashing the same password twice gives different hashes (random salt) |
| Password check | The right password is accepted; a wrong password, a different letter case and an empty password are rejected |
| JWT token | The token holds the user id and an expiry time; it expires after the configured minutes; a token signed with another key, an edited token and an expired token are all rejected |

## 2. API tests: `test_auth.py` (22 tests, 25 runs)

These send HTTP requests to the app through FastAPI's `TestClient`.

| Endpoint | What is checked |
|---|---|
| `POST /api/auth/register` | 201 and the password is never returned; same email twice → 400; invalid email → 422; each missing field → 422 (one test run 4 times with `parametrize`) |
| `POST /api/auth/login` | Right password → 200 with a bearer token for that user; wrong password → 401; unknown email → the same 401 message, so nobody can find out which emails have accounts; invalid email → 422 |
| `GET /api/users/me` | No token, a broken token, an expired token or a token for a deleted user → 401; a valid token → 200 with the right user |
| `PUT /api/users/me` | The new name is saved; only the fields that were sent change; an empty name → 422; the email can't be changed; no token → 401; a user can't change another user's profile |

## 3. Known gap found by the tests

`test_register_with_too_short_password_returns_422` is marked **xfail** (expected to fail): the backend accepts a 1-character password, because `UserCreate` has no minimum length. The frontend already asks for at least 8 characters.

**Fix:** add `Field(min_length=8)` to `password` in `app/schemas/user.py`, then remove the `xfail` mark so the test passes.

## 4. Other tests in the project

| File | Tests | Covers |
|---|---|---|
| `test_workouts.py` | 13 | Workouts and their exercises (Person 2) |
| `test_exercises.py` | 5 | Exercise library (Person 2) |
| `test_gym.py` | 5 | Gym check-in and check-out (Person 4) |
| `test_ownership.py` | 4 | Users can't see or change each other's data |

**Total on this branch: 61 test functions (64 runs).**
