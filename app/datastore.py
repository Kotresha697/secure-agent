import copy
import json
import threading
from datetime import datetime
from pathlib import Path
from typing import Any


class DataStore:
    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        self.lock = threading.RLock()
        self.original = self._load_original()
        self.state: dict[str, Any] = {}
        self.action_log = data_dir.parent / "actions_log.jsonl"
        self.tasks: list[dict[str, Any]] = []
        self.feedback: list[dict[str, Any]] = []
        self.reschedule_counts: dict[str, int] = {}
        self.reset()

    def _load_original(self) -> dict[str, Any]:
        names = [
            "students", "parents", "coaches", "roadmaps",
            "sessions", "progress_logs", "faqs", "meta",
        ]
        return {
            name: json.loads((self.data_dir / f"{name}.json").read_text(encoding="utf-8"))
            for name in names
        }

    def reset(self) -> None:
        with self.lock:
            self.action_log.write_text("", encoding="utf-8")
            self.state = copy.deepcopy(self.original)
            self.tasks = []
            self.feedback = []
            self.reschedule_counts = {}

    def now(self) -> datetime:
        return datetime.fromisoformat(self.state["meta"]["now"])

    def append_action(self, entry: dict[str, Any]) -> None:
        with self.lock:
            with self.action_log.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
