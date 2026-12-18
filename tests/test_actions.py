from app.main import store


def test_successful_reschedule_visible_and_logged(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {
            "session_id": "S005",
            "new_datetime": "2026-12-28T17:30:00+05:30",
        },
    })
    assert response.json()["ok"] is True

    listed = client.post("/tools/list_sessions", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {"student_id": "ST014", "status": "upcoming"},
    })
    assert any(item["session_id"] == "S005" and item["start"] == "2026-12-28T17:30:00+05:30"
               for item in listed.json()["data"]["sessions"])
    lines = store.action_log.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 1


def test_reschedule_past_time_fails_without_log(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {"session_id": "S005", "new_datetime": "2026-12-20T17:30:00+05:30"},
    })
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_reschedule_requires_notice_before_current_session(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P008",
        "role": "parent",
        "args": {
            "session_id": "S007",
            "new_datetime": "2026-12-24T17:30:00+05:30",
        },
    })
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_reschedule_conflict_is_atomic(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {
            "session_id": "S001",
            "new_datetime": "2027-01-05T17:30:00+05:30",
        },
    })
    assert response.json()["error"]["code"] == "invalid_request"
    original = next(item for item in store.state["sessions"] if item["session_id"] == "S001")
    assert original["start"] == "2026-12-22T18:00:00+05:30"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_reschedule_requires_timezone(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {"session_id": "S005", "new_datetime": "2026-12-28T17:30:00"},
    })
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_completed_session_not_reschedulable(client):
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P012",
        "role": "parent",
        "args": {"session_id": "S057", "new_datetime": "2026-12-28T17:30:00+05:30"},
    })
    assert response.json()["error"]["code"] == "needs_clarification"


def test_successful_escalation(client):
    response = client.post("/tools/escalate_to_coach", json={
        "caller_id": "P009",
        "role": "parent",
        "args": {
            "student_id": "ST009",
            "reason": "mentor_change",
            "summary": "Evening sessions are needed.",
        },
    })
    assert response.json()["data"]["task"]["task_id"] == "T-0001"
    assert store.action_log.read_text(encoding="utf-8").strip()


def test_empty_feedback_rejected(client):
    response = client.post("/tools/log_feedback", json={
        "caller_id": "ST010",
        "role": "teen",
        "args": {"student_id": "ST010", "text": "   "},
    })
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_unauthorized_actions_do_not_log_or_mutate(client):
    reschedule = client.post("/tools/reschedule_session", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"session_id": "S005", "new_datetime": "2026-12-28T17:30:00+05:30"},
    })
    escalation = client.post("/tools/escalate_to_coach", json={
        "caller_id": "P001",
        "role": "parent",
        "args": {"student_id": "ST009", "reason": "support", "summary": "Follow up."},
    })
    feedback = client.post("/tools/log_feedback", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {"student_id": "ST009", "text": "Feedback."},
    })

    assert [response.json()["error"]["code"] for response in (reschedule, escalation, feedback)] == [
        "forbidden", "forbidden", "forbidden",
    ]
    session = next(item for item in store.state["sessions"] if item["session_id"] == "S005")
    assert session["start"] == "2026-12-29T16:30:00+05:30"
    assert store.tasks == []
    assert store.feedback == []
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_action_log_failure_does_not_mutate_state(client, monkeypatch):
    def fail_log(entry):
        raise OSError("disk unavailable")

    monkeypatch.setattr(store, "append_action", fail_log)
    response = client.post("/tools/reschedule_session", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {
            "session_id": "S005",
            "new_datetime": "2026-12-28T17:30:00+05:30",
        },
    })
    assert response.json()["error"]["code"] == "invalid_request"
    session = next(item for item in store.state["sessions"] if item["session_id"] == "S005")
    assert session["start"] == "2026-12-29T16:30:00+05:30"
    assert store.reschedule_counts == {}
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_action_timestamps_use_dataset_time(client):
    response = client.post("/tools/log_feedback", json={
        "caller_id": "ST010",
        "role": "teen",
        "args": {"student_id": "ST010", "text": "Good session."},
    })
    assert response.json()["ok"] is True
    import json
    action = json.loads(store.action_log.read_text(encoding="utf-8").strip())
    assert action["timestamp"] == store.state["meta"]["now"]


def test_escalation_and_feedback_logs_are_valid_jsonl(client):
    escalation = client.post("/tools/escalate_to_coach", json={
        "caller_id": "P009",
        "role": "parent",
        "args": {
            "student_id": "ST009",
            "reason": "support",
            "summary": "Please follow up.",
        },
    })
    feedback = client.post("/tools/log_feedback", json={
        "caller_id": "ST010",
        "role": "teen",
        "args": {"student_id": "ST010", "text": "The session was helpful."},
    })
    assert escalation.json()["ok"] is True
    assert feedback.json()["ok"] is True

    import json
    entries = [
        json.loads(line)
        for line in store.action_log.read_text(encoding="utf-8").splitlines()
    ]
    assert [entry["action"] for entry in entries] == [
        "escalate_to_coach",
        "log_feedback",
    ]
