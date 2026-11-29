def test_exercises_need_login(client):
    assert client.get("/api/exercises").status_code in (401, 403)


def test_seed_list_is_loaded(client, auth):
    r = client.get("/api/exercises", headers=auth)
    assert r.status_code == 200
    names = {e["name"] for e in r.json()}
    assert {"Bench Press", "Squat", "Deadlift"} <= names


def test_filter_by_muscle_group_and_search(client, auth):
    r = client.get("/api/exercises", params={"muscle_group": "Chest"}, headers=auth)
    assert r.status_code == 200
    assert r.json() and all(e["muscle_group"] == "chest" for e in r.json())

    r = client.get("/api/exercises", params={"search": "curl"}, headers=auth)
    assert {e["name"] for e in r.json()} >= {"Bicep Curl", "Hammer Curl"}


def test_create_exercise_and_duplicate(client, auth):
    r = client.post("/api/exercises", json={"name": "Face Pull", "muscle_group": "Shoulders"}, headers=auth)
    assert r.status_code == 201
    assert r.json()["muscle_group"] == "shoulders"

    r = client.post("/api/exercises", json={"name": "face pull", "muscle_group": "shoulders"}, headers=auth)
    assert r.status_code == 400


def test_create_exercise_invalid(client, auth):
    r = client.post("/api/exercises", json={"name": "", "muscle_group": "legs"}, headers=auth)
    assert r.status_code == 422
