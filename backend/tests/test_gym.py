from datetime import datetime, timedelta, timezone

from app.database import SessionLocal
from app.models.gym_session import GymSession


def test_gym_needs_login(client):
    assert client.post("/api/gym/check-in").status_code in (401, 403)


def test_check_in_and_out(client, auth):
    r = client.post("/api/gym/check-in", headers=auth)
    assert r.status_code == 201
    session = r.json()
    assert session["check_out"] is None and session["duration"] is None

    assert client.get("/api/gym/current", headers=auth).json()["id"] == session["id"]
    # cannot check in twice
    assert client.post("/api/gym/check-in", headers=auth).status_code == 400

    r = client.post("/api/gym/check-out", headers=auth)
    assert r.status_code == 200
    assert r.json()["check_out"] is not None
    assert r.json()["duration"] == 0

    assert client.get("/api/gym/current", headers=auth).json() is None
    assert client.post("/api/gym/check-out", headers=auth).status_code == 400


def test_check_out_without_check_in(client, auth):
    assert client.post("/api/gym/check-out", headers=auth).status_code == 400


def test_duration_is_calculated(client, auth):
    r = client.post("/api/gym/check-in", headers=auth)
    sid = r.json()["id"]
    # Pretend the user checked in 75 minutes ago
    with SessionLocal() as db:
        s = db.get(GymSession, sid)
        s.check_in = datetime.now(timezone.utc) - timedelta(minutes=75, seconds=10)
        db.commit()

    r = client.post("/api/gym/check-out", headers=auth)
    assert r.json()["duration"] == 75


def test_history_and_weekly(client, auth):
    for _ in range(2):
        client.post("/api/gym/check-in", headers=auth)
        client.post("/api/gym/check-out", headers=auth)

    r = client.get("/api/gym/history", headers=auth)
    assert r.status_code == 200
    assert len(r.json()) == 2

    r = client.get("/api/gym/weekly", headers=auth)
    assert r.status_code == 200
    assert r.json()["sessions"] == 2
