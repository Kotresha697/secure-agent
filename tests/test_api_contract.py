from app.main import app


def test_registry_has_eight_tools(client):
    response = client.get("/tools")
    assert response.status_code == 200
    names = [item["name"] for item in response.json()["tools"]]
    assert names == [
        "list_students", "get_roadmap", "list_sessions", "get_progress",
        "search_faqs", "reschedule_session", "escalate_to_coach", "log_feedback",
    ]


def test_missing_arguments_use_assignment_error_format(client):
    response = client.post("/tools/get_roadmap", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {},
    })
    assert response.json()["ok"] is False
    assert response.json()["error"]["code"] == "invalid_request"


def test_unknown_tool_uses_assignment_error_format(client):
    response = client.post("/tools/not_a_tool", json={
        "caller_id": "ST001",
        "role": "teen",
        "args": {},
    })
    assert response.json() == {
        "ok": False,
        "error": {
            "code": "invalid_request",
            "message": "Unknown tool name.",
        },
    }


def test_invalid_json_uses_assignment_error_format(client):
    response = client.post(
        "/tools/list_students",
        content='{"caller_id":',
        headers={"content-type": "application/json"},
    )
    assert response.json()["ok"] is False
    assert response.json()["error"]["code"] == "invalid_request"


def test_tool_schemas_advertise_runtime_constraints(client):
    tools = {item["name"]: item for item in client.get("/tools").json()["tools"]}
    progress = tools["get_progress"]["parameters"]["properties"]
    assert progress["from"]["anyOf"][0]["pattern"] == r"^\d{4}-\d{2}-\d{2}$"
    assert progress["to"]["anyOf"][0]["pattern"] == r"^\d{4}-\d{2}-\d{2}$"
    assert tools["reschedule_session"]["parameters"]["properties"]["new_datetime"]["format"] == "date-time"


def test_demo_config_is_development_only_and_exposes_minimal_identity(client, monkeypatch):
    monkeypatch.delenv("SECUREAGENT_DEVELOPMENT_MODE")
    assert client.get("/demo-config").status_code == 404

    monkeypatch.setenv("SECUREAGENT_DEVELOPMENT_MODE", "1")
    config = client.get("/demo-config")
    assert config.status_code == 200
    body = config.json()
    assert body["now"] == "2026-12-21T10:00:00+05:30"
    assert body["timezone"] == "Asia/Kolkata"
    assert len(body["callers"]) == 33
    assert {"caller_id": "ST001", "role": "teen", "display_name": "Ishaan Verma"} in body["callers"]
    assert all(set(caller) == {"caller_id", "role", "display_name"} for caller in body["callers"])
    assert "phone" not in config.text
    assert "email" not in config.text


def test_reset_requires_explicit_development_opt_in(client, monkeypatch):
    from app.main import store

    original_now = store.state["meta"]["now"]
    store.state["meta"]["now"] = "changed"
    monkeypatch.delenv("SECUREAGENT_ENABLE_RESET")

    response = client.post("/reset")

    assert response.status_code == 404
    assert store.state["meta"]["now"] == "changed"
    store.state["meta"]["now"] = original_now
