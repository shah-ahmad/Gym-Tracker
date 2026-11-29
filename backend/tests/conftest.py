"""Test setup: a throwaway SQLite database instead of PostgreSQL.

Run from the backend folder:  pytest
"""
import os
import tempfile
from pathlib import Path

# Must be set before "app" is imported
_db_file = Path(tempfile.gettempdir()) / "gymtracker_test.db"
if _db_file.exists():
    _db_file.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{_db_file}"
os.environ["SECRET_KEY"] = "test-secret-key-only-for-tests-0123456789"

import itertools  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

_counter = itertools.count(1)


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def _new_user_headers(client) -> dict:
    n = next(_counter)
    email = f"user{n}@example.com"
    password = "Password123!"
    r = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "first_name": "Test", "last_name": f"User{n}"},
    )
    assert r.status_code == 201, r.text
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def auth(client):
    """Headers for a brand-new logged-in user (User A)."""
    return _new_user_headers(client)


@pytest.fixture
def other_auth(client):
    """Headers for a second user (User B)."""
    return _new_user_headers(client)


@pytest.fixture
def exercise_id(client, auth):
    r = client.get("/api/exercises", headers=auth)
    return r.json()[0]["id"]
