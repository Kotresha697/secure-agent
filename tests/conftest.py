import pytest
from fastapi.testclient import TestClient

from app.main import app, store


@pytest.fixture(autouse=True)
def reset_state():
    store.reset()
    yield
    store.reset()


@pytest.fixture
def client():
    return TestClient(app)
