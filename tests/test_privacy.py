def test_parent_cannot_access_unlinked_child(client):
    response = client.post("/tools/get_roadmap", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"student_id": "ST003"},
    })
    assert response.json()["ok"] is False
    assert response.json()["error"]["code"] == "forbidden"


def test_teen_cannot_access_another_student(client):
    response = client.post("/tools/list_sessions", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {"student_id": "ST002", "status": "upcoming"},
    })
    assert response.json()["error"]["code"] == "forbidden"


def test_coach_cannot_access_unassigned_student(client):
    response = client.post("/tools/get_progress", json={
        "caller_id": "C01",
        "role": "coach",
        "args": {"student_id": "ST003"},
    })
    assert response.json()["error"]["code"] == "forbidden"


def test_caller_role_mismatch(client):
    response = client.post("/tools/list_students", json={
        "caller_id": "P001",
        "role": "coach",
        "args": {},
    })
    assert response.json()["error"]["code"] == "forbidden"


def test_session_response_never_exposes_internal_note(client):
    response = client.post("/tools/list_sessions", json={
        "caller_id": "ST003",
        "role": "teen",
        "args": {"student_id": "ST003"},
    })
    assert response.status_code == 200
    assert "internal_note" not in response.text


def test_unknown_caller_cannot_probe_unknown_student(client):
    response = client.post("/tools/get_roadmap", json={
        "caller_id": "P999",
        "role": "parent",
        "args": {"student_id": "ST999"},
    })
    assert response.json()["error"]["code"] == "forbidden"


def test_inconsistent_parent_relationship_is_denied(client):
    from app.main import store

    store.state["parents"][0]["student_ids"].append("ST002")
    response = client.post("/tools/list_students", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {},
    })
    assert [s["student_id"] for s in response.json()["data"]["students"]] == ["ST001"]


def test_inconsistent_coach_assignment_is_denied(client):
    from app.main import store

    store.state["students"][0]["coach_id"] = "C02"
    response = client.post("/tools/get_roadmap", json={
        "caller_id": "C01",
        "role": "coach",
        "args": {"student_id": "ST001"},
    })
    assert response.json()["error"]["code"] == "forbidden"


def test_unauthorized_duplicate_session_does_not_disclose_ambiguity(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"session_id": "S057", "new_datetime": "2026-12-28T17:30:00+05:30"},
    })
    assert response.json()["error"]["code"] == "forbidden"
