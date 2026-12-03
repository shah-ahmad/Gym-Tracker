"""Deleting water and weight entries, and the bigger exercise seed."""


def test_seed_has_full_library(client, auth):
    names = {e["name"] for e in client.get("/api/exercises", headers=auth).json()}
    assert len(names) >= 140
    assert {"Hip Thrust", "Face Pull", "Bulgarian Split Squat", "Bench Press"} <= names


def test_delete_water_entry(client, auth, other_auth):
    first = client.post("/api/water", json={"amount_ml": 250}, headers=auth).json()
    client.post("/api/water", json={"amount_ml": 500}, headers=auth)

    # Someone else cannot delete it
    assert client.delete(f"/api/water/{first['id']}", headers=other_auth).status_code == 404

    assert client.delete(f"/api/water/{first['id']}", headers=auth).status_code == 204
    today = client.get("/api/water/today", headers=auth).json()
    assert today["total_ml"] == 500 and len(today["entries"]) == 1
    assert client.delete(f"/api/water/{first['id']}", headers=auth).status_code == 404


def test_delete_weight_entry(client, auth, other_auth):
    entry = client.post("/api/weight", json={"weight_kg": 80.5}, headers=auth).json()
    assert client.delete(f"/api/weight/{entry['id']}", headers=other_auth).status_code == 404
    assert client.delete(f"/api/weight/{entry['id']}", headers=auth).status_code == 204
    assert client.get("/api/weight/history", headers=auth).json() == []


def test_delete_needs_login(client):
    assert client.delete("/api/water/1").status_code in (401, 403)
    assert client.delete("/api/weight/1").status_code in (401, 403)
