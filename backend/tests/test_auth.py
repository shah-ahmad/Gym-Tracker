"""API (integration) tests for register, login and the current user.

TestClient sends fake HTTP requests to FastAPI. conftest.py points the app at a
throwaway SQLite file, so the real PostgreSQL database is never touched.
Pattern: Arrange (prepare) -> Act (do one thing) -> Assert (check the result).
"""
import itertools
from datetime import datetime, timedelta, timezone

import jwt
import pytest

from app.utils.security import ALGORITHM, SECRET_KEY, create_access_token

PASSWORD = "Password123!"
_n = itertools.count(1)


def new_email(label: str) -> str:
    """A different email for every test, because all tests share one database."""
    return f"auth.{label}.{next(_n)}@example.com"


def register(client, email, password=PASSWORD, first_name="Tri", last_name="Nguyen"):
    return client.post("/api/auth/register", json={
        "email": email, "password": password, "first_name": first_name, "last_name": last_name,
    })


def login(client, email, password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- register ----------

def test_register_returns_user_without_password(client):
    email = new_email("register")
    r = register(client, email)                                         # Act
    assert r.status_code == 201                                         # Assert
    body = r.json()
    assert body["email"] == email
    assert body["first_name"] == "Tri" and body["last_name"] == "Nguyen"
    assert isinstance(body["id"], int) and "created_at" in body
    assert "password" not in body and "password_hash" not in body       # never sent back


def test_register_same_email_twice_returns_400(client):
    email = new_email("twice")
    assert register(client, email).status_code == 201                   # Arrange: first time works
    r = register(client, email, first_name="Other")                     # Act: same email again
    assert r.status_code == 400                                         # Assert
    assert r.json()["detail"] == "Email already registered"


def test_register_with_invalid_email_returns_422(client):
    r = register(client, "not-an-email")
    assert r.status_code == 422


@pytest.mark.parametrize("missing", ["email", "password", "first_name", "last_name"])
def test_register_with_missing_field_returns_422(client, missing):
    body = {"email": new_email("missing"), "password": PASSWORD, "first_name": "Tri", "last_name": "Nguyen"}
    body.pop(missing)
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 422


@pytest.mark.xfail(strict=True, reason="Known gap: UserCreate has no minimum password length yet, so '1' is accepted")
def test_register_with_too_short_password_returns_422(client):
    r = register(client, new_email("short"), password="1")
    assert r.status_code == 422


# ---------- login ----------

def test_login_with_right_password_returns_token(client):
    email = new_email("login")
    register(client, email)                                             # Arrange
    r = login(client, email)                                            # Act
    assert r.status_code == 200                                         # Assert
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"].count(".") == 2                         # header.payload.signature


def test_login_token_belongs_to_that_user(client):
    email = new_email("owner")
    user_id = register(client, email).json()["id"]
    token = login(client, email).json()["access_token"]
    payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    assert payload["sub"] == str(user_id)


def test_login_with_wrong_password_returns_401(client):
    email = new_email("wrongpw")
    register(client, email)
    r = login(client, email, password="wrong-password")
    assert r.status_code == 401
    assert r.json()["detail"] == "Incorrect email or password"


def test_login_with_unknown_email_gives_the_same_401(client):
    # Same message as a wrong password, so nobody can find out which emails exist
    r = login(client, new_email("nobody"))
    assert r.status_code == 401
    assert r.json()["detail"] == "Incorrect email or password"


def test_login_with_invalid_email_returns_422(client):
    r = login(client, "not-an-email")
    assert r.status_code == 422


# ---------- GET /api/users/me ----------

def test_me_without_token_returns_401(client):
    r = client.get("/api/users/me")
    assert r.status_code == 401


def test_me_with_token_returns_the_logged_in_user(client):
    email = new_email("me")
    register(client, email, first_name="Linh", last_name="Tran")
    token = login(client, email).json()["access_token"]
    r = client.get("/api/users/me", headers=bearer(token))
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == email
    assert body["first_name"] == "Linh" and body["last_name"] == "Tran"
    assert "password_hash" not in body


def test_me_with_auth_fixture_returns_200(client, auth):
    # The auth fixture from conftest.py registers and logs in a fresh user
    r = client.get("/api/users/me", headers=auth)
    assert r.status_code == 200
    assert r.json()["email"].endswith("@example.com")


def test_me_with_garbage_token_returns_401(client):
    r = client.get("/api/users/me", headers=bearer("not.a.token"))
    assert r.status_code == 401


def test_me_with_expired_token_returns_401(client):
    email = new_email("expired")
    user_id = register(client, email).json()["id"]
    expired = jwt.encode(
        {"sub": str(user_id), "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        SECRET_KEY, algorithm=ALGORITHM,
    )
    r = client.get("/api/users/me", headers=bearer(expired))
    assert r.status_code == 401


def test_me_with_token_of_missing_user_returns_401(client):
    # A correctly signed token, but no user has this id
    r = client.get("/api/users/me", headers=bearer(create_access_token(999999)))
    assert r.status_code == 401


# ---------- PUT /api/users/me ----------

def test_update_first_name_is_saved(client, auth):
    r = client.put("/api/users/me", json={"first_name": "Minh"}, headers=auth)   # Act
    assert r.status_code == 200                                                    # Assert
    assert r.json()["first_name"] == "Minh"
    again = client.get("/api/users/me", headers=auth)                              # read it back
    assert again.json()["first_name"] == "Minh"


def test_update_only_changes_fields_that_were_sent(client, auth):
    before = client.get("/api/users/me", headers=auth).json()
    r = client.put("/api/users/me", json={"last_name": "Pham"}, headers=auth)
    after = r.json()
    assert after["last_name"] == "Pham"
    assert after["first_name"] == before["first_name"]
    assert after["email"] == before["email"]


def test_update_with_empty_name_returns_422(client, auth):
    r = client.put("/api/users/me", json={"first_name": ""}, headers=auth)
    assert r.status_code == 422


def test_update_cannot_change_email(client, auth):
    before = client.get("/api/users/me", headers=auth).json()["email"]
    client.put("/api/users/me", json={"email": "hacker@example.com"}, headers=auth)
    assert client.get("/api/users/me", headers=auth).json()["email"] == before


def test_update_without_token_returns_401(client):
    r = client.put("/api/users/me", json={"first_name": "X"})
    assert r.status_code == 401


def test_users_only_change_their_own_profile(client, auth, other_auth):
    client.put("/api/users/me", json={"first_name": "Changed"}, headers=auth)
    other = client.get("/api/users/me", headers=other_auth).json()
    assert other["first_name"] == "Test"                               # conftest's default name
