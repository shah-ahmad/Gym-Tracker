"""Individual sets, goals, history paging and weekly gym stats in local time."""


def _ids(client, auth, *names):
    by_name = {e["name"]: e["id"] for e in client.get("/api/exercises", headers=auth).json()}
    return [by_name[n] for n in names]


def test_create_with_individual_sets(client, auth):
    bench, curl = _ids(client, auth, "Bench Press", "Bicep Curl")
    r = client.post("/api/workouts", json={"name": "Push", "exercises": [
        {"exercise_id": bench, "set_details": [{"reps": 8, "weight": 100}, {"reps": 7, "weight": 100}, {"reps": 10, "weight": 80}]},
        {"exercise_id": curl, "sets": 3, "reps": 12, "weight": 15},
    ]}, headers=auth)
    assert r.status_code == 201, r.text
    first, second = r.json()["exercises"]
    assert [first["sets"], first["reps"], first["weight"]] == [3, 8, 100]  # top set
    assert [(s["reps"], s["weight"]) for s in first["set_details"]] == [(8, 100), (7, 100), (10, 80)]
    assert first["volume"] == 8 * 100 + 7 * 100 + 10 * 80
    assert second["set_details"] == [] and second["volume"] == 3 * 12 * 15

    w = r.json()["id"]
    client.post(f"/api/workouts/{w}/complete", json={"duration": 50}, headers=auth)
    history = client.get("/api/workouts/history", headers=auth).json()
    assert history[0]["total_volume"] == 2300 + 540


def test_sets_or_details_required(client, auth):
    (bench,) = _ids(client, auth, "Bench Press")
    r = client.post("/api/workouts", json={"name": "Bad", "exercises": [{"exercise_id": bench}]}, headers=auth)
    assert r.status_code == 422
    r = client.post("/api/workouts", json={"name": "Bad", "exercises": [{"exercise_id": bench, "set_details": [{"reps": 0}]}]}, headers=auth)
    assert r.status_code == 422


def test_update_switches_between_simple_and_individual_sets(client, auth):
    (squat,) = _ids(client, auth, "Squat")
    w = client.post("/api/workouts", json={"name": "Legs", "exercises": [{"exercise_id": squat, "sets": 3, "reps": 5, "weight": 100}]}, headers=auth).json()
    item = w["exercises"][0]["id"]
    url = f"/api/workouts/{w['id']}/exercises/{item}"

    r = client.put(url, json={"set_details": [{"reps": 5, "weight": 100}, {"reps": 5, "weight": 105}], "sets": 9}, headers=auth)
    assert r.status_code == 200
    assert [r.json()["sets"], r.json()["weight"], len(r.json()["set_details"])] == [2, 105, 2]

    r = client.put(url, json={"reps": 6}, headers=auth)  # simple field -> individual sets dropped
    assert r.json()["set_details"] == [] and r.json()["reps"] == 6 and r.json()["sets"] == 2

    client.put(url, json={"set_details": [{"reps": 3, "weight": 110}]}, headers=auth)
    r = client.put(url, json={"set_details": []}, headers=auth)
    assert r.json()["set_details"] == [] and r.json()["weight"] == 110

    # Added later with individual sets, and deleting the workout removes them
    r = client.post(f"/api/workouts/{w['id']}/exercises", json={"exercise_id": squat, "set_details": [{"reps": 10, "weight": 60}]}, headers=auth)
    assert r.status_code == 201 and r.json()["volume"] == 600
    assert client.delete(f"/api/workouts/{w['id']}", headers=auth).status_code == 204


def test_history_offset(client, auth):
    for i in range(3):
        w = client.post("/api/workouts", json={"name": f"W{i}", "date": f"2026-01-0{i + 1}"}, headers=auth).json()
        client.post(f"/api/workouts/{w['id']}/complete", headers=auth)
    page1 = client.get("/api/workouts/history", params={"limit": 2}, headers=auth).json()
    page2 = client.get("/api/workouts/history", params={"limit": 2, "offset": 2}, headers=auth).json()
    assert [w["name"] for w in page1 + page2] == ["W2", "W1", "W0"]


def test_goals_defaults_update_and_privacy(client, auth, other_auth):
    assert client.get("/api/goals").status_code in (401, 403)
    assert client.get("/api/goals", headers=auth).json() == {"weekly_workouts": 3, "daily_water_ml": 2500, "target_weight_kg": None}

    r = client.put("/api/goals", json={"weekly_workouts": 4, "target_weight_kg": 72.5}, headers=auth)
    assert r.status_code == 200
    assert r.json() == {"weekly_workouts": 4, "daily_water_ml": 2500, "target_weight_kg": 72.5}
    r = client.put("/api/goals", json={"daily_water_ml": 3000, "target_weight_kg": None}, headers=auth)
    assert r.json() == {"weekly_workouts": 4, "daily_water_ml": 3000, "target_weight_kg": None}

    assert client.put("/api/goals", json={"weekly_workouts": 0}, headers=auth).status_code == 422
    assert client.put("/api/goals", json={"daily_water_ml": 20000}, headers=auth).status_code == 422
    assert client.get("/api/goals", headers=other_auth).json()["weekly_workouts"] == 3


def test_gym_weekly_accepts_timezone(client, auth):
    client.post("/api/gym/check-in", headers=auth)
    client.post("/api/gym/check-out", headers=auth)
    for offset in (0, -840, 840, -60):
        r = client.get("/api/gym/weekly", params={"tz_offset": offset}, headers=auth)
        assert r.status_code == 200
        assert r.json()["sessions"] >= 0
    assert client.get("/api/gym/weekly", params={"tz_offset": 0}, headers=auth).json()["sessions"] == 1
    assert client.get("/api/gym/weekly", params={"tz_offset": 900}, headers=auth).status_code == 422
