import json
from pathlib import Path

from app.main import app


def test_all_sample_calls(client):
    samples = json.loads(
        (Path(__file__).resolve().parent.parent / "data" / "sample_calls.json").read_text()
    )
    for sample in samples:
        response = client.post(
            f"/tools/{sample['tool']}",
            json=sample["request"],
        )
        assert response.status_code == 200
        assert response.json() == sample["response"]
