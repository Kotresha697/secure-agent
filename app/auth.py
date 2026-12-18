from typing import Any

from .datastore import DataStore
from .errors import AppError


def validate_caller(store: DataStore, caller_id: str, role: str) -> dict[str, Any]:
    if role == "teen":
        student = next(
            (item for item in store.state["students"] if item["student_id"] == caller_id),
            None,
        )
        if student is None:
            raise AppError("forbidden", "The caller ID does not match the supplied role.")
        return student

    if role == "parent":
        parent = next(
            (item for item in store.state["parents"] if item["parent_id"] == caller_id),
            None,
        )
        if parent is None:
            raise AppError("forbidden", "The caller ID does not match the supplied role.")
        return parent

    coach = next(
        (item for item in store.state["coaches"] if item["coach_id"] == caller_id),
        None,
    )
    if coach is None:
        raise AppError("forbidden", "The caller ID does not match the supplied role.")
    return coach


def authorize_student(store: DataStore, caller_id: str, role: str, student_id: str) -> dict[str, Any]:
    caller = validate_caller(store, caller_id, role)
    student = next(
        (item for item in store.state["students"] if item["student_id"] == student_id),
        None,
    )
    if student is None:
        raise AppError("not_found", "The requested student could not be found.")

    if role == "teen":
        allowed = caller_id == student_id
    elif role == "parent":
        allowed = student_id in caller.get("student_ids", [])
        # Also require the reverse relationship to be certain.
        allowed = allowed and caller_id in student.get("parent_ids", [])
    else:
        assigned = caller.get("student_ids", [])
        allowed = student_id in assigned and student.get("coach_id") == caller_id

    if not allowed:
        raise AppError("forbidden", "You are not authorized to access this student.")
    return student


def caller_student_ids(store: DataStore, caller_id: str, role: str) -> set[str]:
    caller = validate_caller(store, caller_id, role)
    if role == "teen":
        candidates = {caller_id}
    else:
        candidates = set(caller.get("student_ids", []))

    authorized = set()
    for student in store.state["students"]:
        student_id = student["student_id"]
        if student_id not in candidates:
            continue
        if role == "teen":
            allowed = student_id == caller_id
        elif role == "parent":
            allowed = caller_id in student.get("parent_ids", [])
        else:
            allowed = student.get("coach_id") == caller_id
        if allowed:
            authorized.add(student_id)
    return authorized
