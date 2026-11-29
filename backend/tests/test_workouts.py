def create_workout(client, headers, **extra):
    body = {"name": "Push Day", **extra}
    r = client.post("/api/workouts", json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_workouts_need_login(client):
    assert client.get("/api/workouts").status_code in (401, 403)
    assert client.post("/api/workouts", json={"name": "x"}).status_code in (401, 403)


def test_create_and_read_workout(client, auth, exercise_id):
    w = create_workout(
        client, auth, date="2026-11-20",
        exercises=[{"exercise_id": exercise_id, "sets": 3, "reps": 10, "weight": 60}],
    )
    assert w["status"] == "planned"
    assert w["date"] == "2026-11-20"
    assert len(w["exercises"]) == 1
    assert w["exercises"][0]["exercise"]["id"] == exercise_id

    r = client.get(f"/api/workouts/{w['id']}", headers=auth)
    assert r.status_code == 200
    assert r.json()["name"] == "Push Day"


def test_create_workout_defaults_to_today(client, auth):
    from datetime import date
    w = create_workout(client, auth)
    assert w["date"] == date.today().isoformat()
    assert w["exercises"] == []


def test_create_workout_validation(client, auth):
    assert client.post("/api/workouts", json={"name": ""}, headers=auth).status_code == 422
    assert client.post("/api/workouts", json={"name": "x", "duration": -5}, headers=auth).status_code == 422
    r = client.post(
        "/api/workouts",
        json={"name": "x", "exercises": [{"exercise_id": 999999, "sets": 3, "reps": 10}]},
        headers=auth,
    )
    assert r.status_code == 404


def test_list_only_own_workouts_and_filter(client, auth, other_auth):
    a = create_workout(client, auth, name="A1")
    create_workout(client, other_auth, name="B1")

    r = client.get("/api/workouts", headers=auth)
    assert r.status_code == 200
    assert [w["name"] for w in r.json()] == ["A1"]

    client.post(f"/api/workouts/{a['id']}/complete", headers=auth)
    assert client.get("/api/workouts", params={"status": "planned"}, headers=auth).json() == []
    assert len(client.get("/api/workouts", params={"status": "completed"}, headers=auth).json()) == 1
    assert client.get("/api/workouts", params={"status": "nope"}, headers=auth).status_code == 422


def test_update_workout(client, auth):
    w = create_workout(client, auth)
    r = client.put(f"/api/workouts/{w['id']}", json={"name": "Leg Day", "duration": 45}, headers=auth)
    assert r.status_code == 200
    assert r.json()["name"] == "Leg Day"
    assert r.json()["duration"] == 45
    assert r.json()["date"] == w["date"]  # untouched

    assert client.put(f"/api/workouts/{w['id']}", json={"name": None}, headers=auth).status_code == 422
    assert client.put(f"/api/workouts/{w['id']}", json={"status": "done"}, headers=auth).status_code == 422


def test_delete_workout(client, auth, exercise_id):
    w = create_workout(client, auth, exercises=[{"exercise_id": exercise_id, "sets": 1, "reps": 1}])
    assert client.delete(f"/api/workouts/{w['id']}", headers=auth).status_code == 204
    assert client.get(f"/api/workouts/{w['id']}", headers=auth).status_code == 404
    assert client.delete(f"/api/workouts/{w['id']}", headers=auth).status_code == 404


def test_missing_workout_is_404(client, auth):
    assert client.get("/api/workouts/999999", headers=auth).status_code == 404


def test_add_update_remove_exercise(client, auth, exercise_id):
    w = create_workout(client, auth)
    r = client.post(
        f"/api/workouts/{w['id']}/exercises",
        json={"exercise_id": exercise_id, "sets": 4, "reps": 8, "weight": 80},
        headers=auth,
    )
    assert r.status_code == 201
    item = r.json()
    assert item["workout_id"] == w["id"] and item["weight"] == 80

    r = client.put(f"/api/workouts/{w['id']}/exercises/{item['id']}", json={"reps": 6}, headers=auth)
    assert r.status_code == 200
    assert r.json()["reps"] == 6 and r.json()["sets"] == 4

    assert len(client.get(f"/api/workouts/{w['id']}", headers=auth).json()["exercises"]) == 1
    assert client.delete(f"/api/workouts/{w['id']}/exercises/{item['id']}", headers=auth).status_code == 204
    assert client.get(f"/api/workouts/{w['id']}", headers=auth).json()["exercises"] == []
    assert client.delete(f"/api/workouts/{w['id']}/exercises/{item['id']}", headers=auth).status_code == 404


def test_add_exercise_errors(client, auth, exercise_id):
    w = create_workout(client, auth)
    url = f"/api/workouts/{w['id']}/exercises"
    assert client.post(url, json={"exercise_id": 999999, "sets": 3, "reps": 10}, headers=auth).status_code == 404
    assert client.post(url, json={"exercise_id": exercise_id, "sets": 0, "reps": 10}, headers=auth).status_code == 422
    assert client.post(url, json={"exercise_id": exercise_id, "sets": 3, "reps": 10, "weight": -1}, headers=auth).status_code == 422


def test_complete_workout(client, auth):
    w = create_workout(client, auth)
    r = client.post(f"/api/workouts/{w['id']}/complete", json={"duration": 55}, headers=auth)
    assert r.status_code == 200
    assert r.json()["status"] == "completed"
    assert r.json()["duration"] == 55
    assert r.json()["completed_at"] is not None

    assert client.post(f"/api/workouts/{w['id']}/complete", headers=auth).status_code == 400


def test_complete_without_body(client, auth):
    w = create_workout(client, auth, duration=30)
    r = client.post(f"/api/workouts/{w['id']}/complete", headers=auth)
    assert r.status_code == 200
    assert r.json()["duration"] == 30


def test_history_only_completed_newest_first(client, auth, exercise_id):
    old = create_workout(
        client, auth, name="Old", date="2026-01-01",
        exercises=[{"exercise_id": exercise_id, "sets": 3, "reps": 10, "weight": 50}],
    )
    new = create_workout(client, auth, name="New", date="2026-02-01")
    create_workout(client, auth, name="Still planned")
    client.post(f"/api/workouts/{old['id']}/complete", headers=auth)
    client.post(f"/api/workouts/{new['id']}/complete", headers=auth)

    r = client.get("/api/workouts/history", headers=auth)
    assert r.status_code == 200
    data = r.json()
    assert [w["name"] for w in data] == ["New", "Old"]
    assert data[1]["exercise_count"] == 1
    assert data[1]["total_volume"] == 1500

    assert len(client.get("/api/workouts/history", params={"limit": 1}, headers=auth).json()) == 1
