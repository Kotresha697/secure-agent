import pytest
from fastapi.testclient import TestClient

from app.main import app, store


@pytest.fixture(autouse=True)
def reset_state():
    store.reset()
    yield
    store.reset()


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SECUREAGENT_DEVELOPMENT_MODE", "1")
    monkeypatch.setenv("SECUREAGENT_ENABLE_RESET", "1")
    return TestClient(app)
