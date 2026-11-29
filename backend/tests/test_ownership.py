"""User B must never see, change, delete or complete User A's data."""


def test_other_user_cannot_touch_workout(client, auth, other_auth, exercise_id):
    w = client.post(
        "/api/workouts",
        json={"name": "Private", "exercises": [{"exercise_id": exercise_id, "sets": 3, "reps": 5}]},
        headers=auth,
    ).json()
    wid = w["id"]
    item_id = w["exercises"][0]["id"]

    assert client.get(f"/api/workouts/{wid}", headers=other_auth).status_code == 404
    assert client.put(f"/api/workouts/{wid}", json={"name": "Hacked"}, headers=other_auth).status_code == 404
    assert client.post(f"/api/workouts/{wid}/complete", headers=other_auth).status_code == 404
    assert client.post(
        f"/api/workouts/{wid}/exercises",
        json={"exercise_id": exercise_id, "sets": 1, "reps": 1},
        headers=other_auth,
    ).status_code == 404
    assert client.put(f"/api/workouts/{wid}/exercises/{item_id}", json={"reps": 99}, headers=other_auth).status_code == 404
    assert client.delete(f"/api/workouts/{wid}/exercises/{item_id}", headers=other_auth).status_code == 404
    assert client.delete(f"/api/workouts/{wid}", headers=other_auth).status_code == 404
    assert client.get("/api/workouts/history", headers=other_auth).json() == []

    # Still unchanged for the owner
    r = client.get(f"/api/workouts/{wid}", headers=auth).json()
    assert r["name"] == "Private" and r["status"] == "planned"
    assert r["exercises"][0]["reps"] == 5


def test_exercise_entry_must_belong_to_that_workout(client, auth, exercise_id):
    w1 = client.post(
        "/api/workouts",
        json={"name": "W1", "exercises": [{"exercise_id": exercise_id, "sets": 3, "reps": 5}]},
        headers=auth,
    ).json()
    w2 = client.post("/api/workouts", json={"name": "W2"}, headers=auth).json()
    item_id = w1["exercises"][0]["id"]
    assert client.delete(f"/api/workouts/{w2['id']}/exercises/{item_id}", headers=auth).status_code == 404


def test_gym_sessions_are_separate(client, auth, other_auth):
    assert client.post("/api/gym/check-in", headers=auth).status_code == 201
    # B is not checked in just because A is
    assert client.post("/api/gym/check-out", headers=other_auth).status_code == 400
    assert client.get("/api/gym/history", headers=other_auth).json() == []
    assert client.get("/api/gym/current", headers=other_auth).json() is None


def test_invalid_token(client):
    bad = {"Authorization": "Bearer not-a-real-token"}
    assert client.get("/api/workouts", headers=bad).status_code == 401
    assert client.get("/api/gym/history", headers=bad).status_code == 401
