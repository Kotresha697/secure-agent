def test_list_students_parent(client):
    response = client.post("/tools/list_students", json={
        "caller_id": "P004",
        "role": "parent",
        "args": {},
    })
    ids = [item["student_id"] for item in response.json()["data"]["students"]]
    assert ids == ["ST005", "ST006"]


def test_duplicate_name_search_requires_clarification(client):
    response = client.post("/tools/list_students", json={
        "caller_id": "C02",
        "role": "coach",
        "args": {"name": "aarav"},
    })
    assert response.json()["error"]["code"] == "needs_clarification"


def test_missing_roadmap(client):
    response = client.post("/tools/get_roadmap", json={
        "caller_id": "P015",
        "role": "parent",
        "args": {"student_id": "ST015"},
    })
    assert response.json()["error"]["code"] == "not_found"


def test_progress_inclusive_range(client):
    response = client.post("/tools/get_progress", json={
        "caller_id": "P012",
        "role": "parent",
        "args": {"student_id": "ST012", "from": "2026-11-06", "to": "2026-12-17"},
    })
    ids = [item["log_id"] for item in response.json()["data"]["entries"]]
    assert ids == ["L045", "L046", "L047", "L048"]


def test_session_status_filter_uses_fixed_time_and_recorded_status(client):
    upcoming = client.post("/tools/list_sessions", json={
        "caller_id": "P005",
        "role": "parent",
        "args": {"student_id": "ST004", "status": "upcoming"},
    })
    assert [item["session_id"] for item in upcoming.json()["data"]["sessions"]] == ["S028"]

    past = client.post("/tools/list_sessions", json={
        "caller_id": "P002",
        "role": "parent",
        "args": {"student_id": "ST002", "status": "past"},
    })
    ids = [item["session_id"] for item in past.json()["data"]["sessions"]]
    assert ids == ["S019", "S006", "S017", "S018"]


def test_malformed_progress_date(client):
    response = client.post("/tools/get_progress", json={
        "caller_id": "P012",
        "role": "parent",
        "args": {"student_id": "ST012", "from": "17/12/2026"},
    })
    assert response.json()["error"]["code"] == "invalid_request"


def test_faq_conflicts_use_newest_reschedule_policy(client):
    response = client.post("/tools/search_faqs", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"query": "How do I reschedule a session?"},
    })
    result = response.json()["data"]["results"][0]
    assert result["faq_id"] == "F017"


def test_internal_faq_hidden_from_parent(client):
    response = client.post("/tools/search_faqs", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"query": "retention discount"},
    })
    assert response.json()["error"]["code"] == "not_found"


def test_unsupported_faq_query_returns_not_found(client):
    response = client.post("/tools/search_faqs", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {"query": "weather forecast on Mars"},
    })
    assert response.json()["error"]["code"] == "not_found"


def test_coach_can_search_internal_faq(client):
    response = client.post("/tools/search_faqs", json={
        "caller_id": "C01",
        "role": "coach",
        "args": {"query": "retention discount"},
    })
    assert response.json()["data"]["results"][0]["faq_id"] == "F020"
