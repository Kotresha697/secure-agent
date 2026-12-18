from app.main import store


def test_reset_restores_reschedule_and_clears_log(client):
    reschedule = client.post("/tools/reschedule_session", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {"session_id": "S005", "new_datetime": "2026-12-28T17:30:00+05:30"},
    })
    assert reschedule.json()["ok"] is True

    reset = client.post("/reset")
    assert reset.json() == {"ok": True, "data": {"reset": True}}

    sessions = client.post("/tools/list_sessions", json={
        "caller_id": "P014",
        "role": "parent",
        "args": {"student_id": "ST014"},
    })
    session = next(item for item in sessions.json()["data"]["sessions"] if item["session_id"] == "S005")
    assert session["start"] == "2026-12-29T16:30:00+05:30"
    assert store.action_log.read_text(encoding="utf-8") == ""


def test_reset_clears_tasks_feedback_and_generated_ids(client):
    client.post("/tools/escalate_to_coach", json={
        "caller_id": "P009",
        "role": "parent",
        "args": {"student_id": "ST009", "reason": "support", "summary": "Follow up."},
    })
    client.post("/tools/log_feedback", json={
        "caller_id": "ST010",
        "role": "teen",
        "args": {"student_id": "ST010", "text": "Feedback."},
    })

    client.post("/reset")

    assert store.tasks == []
    assert store.feedback == []
    assert store.action_log.read_text(encoding="utf-8") == ""
    next_task = client.post("/tools/escalate_to_coach", json={
        "caller_id": "P009",
        "role": "parent",
        "args": {"student_id": "ST009", "reason": "support", "summary": "Again."},
    })
    next_feedback = client.post("/tools/log_feedback", json={
        "caller_id": "ST010",
        "role": "teen",
        "args": {"student_id": "ST010", "text": "Again."},
    })
    assert next_task.json()["data"]["task"]["task_id"] == "T-0001"
    assert next_feedback.json()["data"]["feedback"]["feedback_id"] == "FB-0001"
