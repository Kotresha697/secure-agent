import re
from datetime import date, datetime, timedelta
from typing import Any

from .auth import authorize_student, caller_student_ids, validate_caller
from .datastore import DataStore
from .errors import AppError
from .schemas import (
    EscalateArgs,
    FeedbackArgs,
    ListSessionsArgs,
    ListStudentsArgs,
    ProgressArgs,
    RescheduleArgs,
    SearchFaqArgs,
    StudentArgs,
)


def list_students(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = ListStudentsArgs.model_validate(raw_args)
    ids = caller_student_ids(store, caller_id, role)

    matches = [
        item for item in store.state["students"]
        if item["student_id"] in ids
    ]
    if args.name:
        needle = args.name.strip().casefold()
        if not needle:
            raise AppError("invalid_request", "Name must not be empty.")
        matches = [
            item for item in matches
            if needle in item["name"].strip().casefold()
        ]

    if len(matches) > 1 and args.name:
        raise AppError(
            "needs_clarification",
            "Multiple authorized students match that name. Provide the exact student ID.",
        )

    return {
        "students": [
            {
                "student_id": item["student_id"],
                "name": item["name"],
                "grade": item["grade"],
                "coach_id": item["coach_id"],
                "status": item["status"],
            }
            for item in matches
        ]
    }


def get_roadmap(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = StudentArgs.model_validate(raw_args)
    authorize_student(store, caller_id, role, args.student_id)
    roadmap = next(
        (item for item in store.state["roadmaps"] if item["student_id"] == args.student_id),
        None,
    )
    if roadmap is None:
        raise AppError("not_found", "A roadmap is not available for this student.")
    return copy_roadmap(roadmap)


def copy_roadmap(roadmap: dict) -> dict:
    return {
        "student_id": roadmap["student_id"],
        "updated_at": roadmap["updated_at"],
        "goals": [
            {
                "goal_id": goal["goal_id"],
                "title": goal["title"],
                "milestones": [
                    {
                        "milestone_id": milestone["milestone_id"],
                        "title": milestone["title"],
                        "status": milestone["status"],
                        "due_date": milestone["due_date"],
                    }
                    for milestone in goal.get("milestones", [])
                ],
            }
            for goal in roadmap.get("goals", [])
        ],
    }


def session_datetime(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def list_sessions(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = ListSessionsArgs.model_validate(raw_args)
    authorize_student(store, caller_id, role, args.student_id)
    now = store.now()

    matches: list[dict[str, Any]] = []
    for session in store.state["sessions"]:
        if session["student_id"] != args.student_id:
            continue
        start = session_datetime(session["start"]).astimezone(now.tzinfo)
        if args.status == "upcoming":
            if session["status"] == "scheduled" and start >= now:
                matches.append(session)
        elif args.status == "past":
            if start < now:
                matches.append(session)
        else:
            matches.append(session)

    matches.sort(key=lambda item: session_datetime(item["start"]))
    sessions = []
    for session in matches:
        family_summary = session.get("summary_for_family")
        sessions.append({
            "session_id": session["session_id"],
            "student_id": session["student_id"],
            "type": session["type"],
            "mentor_name": session["mentor_name"],
            "start": session["start"],
            "duration_min": session["duration_min"],
            "status": session["status"],
            "summary": family_summary if family_summary else None,
        })
    return {"sessions": sessions}


def get_progress(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = ProgressArgs.model_validate(raw_args)
    authorize_student(store, caller_id, role, args.student_id)

    from_date = parse_iso_date(args.from_, "from")
    to_date = parse_iso_date(args.to, "to")
    if from_date and to_date and from_date > to_date:
        raise AppError("invalid_request", "The progress date range is invalid.")

    entries = []
    for entry in store.state["progress_logs"]:
        if entry["student_id"] != args.student_id:
            continue
        try:
            entry_date = date.fromisoformat(entry["date"])
        except (TypeError, ValueError):
            continue
        if from_date and entry_date < from_date:
            continue
        if to_date and entry_date > to_date:
            continue
        entries.append({
            "log_id": entry["log_id"],
            "student_id": entry["student_id"],
            "date": entry["date"],
            "text": entry["text"],
        })
    entries.sort(key=lambda item: item["date"])
    return {"entries": entries}


def parse_iso_date(value: str | None, name: str) -> date | None:
    if value is None:
        return None
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise AppError("invalid_request", f"The '{name}' date must use YYYY-MM-DD format.")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise AppError("invalid_request", f"The '{name}' date is invalid.")


STOP_WORDS = {
    "a", "an", "and", "are", "can", "do", "does", "for", "how", "i", "on",
    "is", "my", "of", "the", "to", "what", "when", "where", "with",
}


def faq_tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {word for word in words if word not in STOP_WORDS}


def search_faqs(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = SearchFaqArgs.model_validate(raw_args)
    validate_caller(store, caller_id, role)
    query = args.query.strip()
    if not query:
        raise AppError("invalid_request", "FAQ query must not be empty.")

    allowed_audience = {"all"}
    if role == "coach":
        allowed_audience.add("internal")

    faqs = [item for item in store.state["faqs"] if item["audience"] in allowed_audience]
    query_tokens = faq_tokens(query)
    if not query_tokens:
        raise AppError("not_found", "No FAQ entry supports this query.")

    scored: list[tuple[float, dict]] = []
    normalized_query = re.sub(r"\s+", " ", query.casefold()).strip()
    synonyms = {
        "move": "reschedule",
        "change": "reschedule",
        "cancel": "miss",
        "refund": "refund",
        "cost": "payment",
        "duration": "long",
    }
    expanded = set(query_tokens)
    for word in list(query_tokens):
        expanded.add(synonyms.get(word, word))

    for faq in faqs:
        normalized_question = re.sub(r"\s+", " ", faq["question"].casefold()).strip()
        faq_tokens_set = faq_tokens(faq["question"] + " " + faq["answer"])
        overlap = len(expanded & faq_tokens_set)
        union = len(expanded | faq_tokens_set)
        score = overlap / union if union else 0.0
        if normalized_query in normalized_question:
            score += 1.0
        elif normalized_question in normalized_query:
            score += 0.8
        score = min(score, 2.0)
        if overlap:
            scored.append((score, faq))

    if not scored:
        raise AppError("not_found", "No FAQ entry supports this query.")

    scored.sort(key=lambda pair: pair[1]["updated_at"], reverse=True)
    scored.sort(key=lambda pair: pair[0], reverse=True)
    top_score = scored[0][0]
    if top_score < 0.20:
        raise AppError("not_found", "No FAQ entry supports this query.")
    contenders = [faq for score, faq in scored if abs(score - top_score) < 0.05]
    distinct_questions = {faq["question"] for faq in contenders}
    if len(distinct_questions) > 1 and top_score < 0.8:
        raise AppError(
            "needs_clarification",
            "The query could match more than one FAQ. Provide a more specific question.",
        )

    results = []
    seen_questions = set()
    for score, faq in scored:
        if score < 0.20:
            continue
        if faq["question"] in seen_questions:
            continue
        seen_questions.add(faq["question"])
        results.append({
            "faq_id": faq["faq_id"],
            "question": faq["question"],
            "answer": faq["answer"],
            "updated_at": faq["updated_at"],
        })
    if not results:
        raise AppError("not_found", "No FAQ entry supports this query.")
    return {"results": results}


def parse_timezone_datetime(value: str) -> datetime:
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        raise AppError("invalid_request", "The requested datetime is invalid.")
    if parsed.tzinfo is None:
        raise AppError("invalid_request", "The requested datetime must include a timezone.")
    return parsed


def intervals_overlap(start_a: datetime, duration_a: int, start_b: datetime, duration_b: int) -> bool:
    end_a = start_a + timedelta(minutes=duration_a)
    end_b = start_b + timedelta(minutes=duration_b)
    return start_a < end_b and start_b < end_a


def reschedule_session(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = RescheduleArgs.model_validate(raw_args)
    validate_caller(store, caller_id, role)

    matches = [
        item for item in store.state["sessions"]
        if item["session_id"] == args.session_id
    ]
    if not matches:
        raise AppError("not_found", "The requested session could not be found.")
    permitted_student_ids = caller_student_ids(store, caller_id, role)
    if any(item["student_id"] not in permitted_student_ids for item in matches):
        raise AppError("forbidden", "You are not authorized to access this session.")
    if len(matches) > 1:
        raise AppError(
            "needs_clarification",
            "The session record is ambiguous. The requested action was not performed.",
        )

    session = matches[0]
    if session["status"] != "scheduled":
        raise AppError("invalid_request", "Only scheduled sessions can be rescheduled.")

    now = store.now()
    old_start = session_datetime(session["start"]).astimezone(now.tzinfo)
    new_start = parse_timezone_datetime(args.new_datetime).astimezone(now.tzinfo)

    if new_start <= now:
        raise AppError("invalid_request", "A session cannot be rescheduled to a past time.")
    if new_start == old_start:
        raise AppError("invalid_request", "The requested time is identical to the current session time.")
    if old_start < now:
        raise AppError("invalid_request", "Past sessions cannot be rescheduled.")
    if old_start - now < timedelta(hours=12):
        raise AppError("invalid_request", "The session requires at least 12 hours notice.")

    month_key = f"{session['student_id']}:{now.year}-{now.month:02d}"
    if store.reschedule_counts.get(month_key, 0) >= 3:
        raise AppError("invalid_request", "This student has reached the monthly rescheduling limit.")

    if (new_start.month == 12 and new_start.day >= 30) or (
        new_start.month == 1 and new_start.day <= 3
    ):
        raise AppError("invalid_request", "Sessions cannot be scheduled during the winter break.")

    for other in store.state["sessions"]:
        if other["session_id"] == session["session_id"]:
            continue
        if other["status"] != "scheduled":
            continue
        other_start = session_datetime(other["start"]).astimezone(now.tzinfo)
        same_student = other["student_id"] == session["student_id"]
        same_mentor = other["mentor_id"] == session["mentor_id"]
        if (same_student or same_mentor) and intervals_overlap(
            new_start,
            session["duration_min"],
            other_start,
            other["duration_min"],
        ):
            raise AppError("invalid_request", "The requested time conflicts with another session.")

    with store.lock:
        if session["start"] == new_start.isoformat():
            raise AppError("invalid_request", "The requested time is identical to the current session time.")
        if store.reschedule_counts.get(month_key, 0) >= 3:
            raise AppError("invalid_request", "This student has reached the monthly rescheduling limit.")
        for other in store.state["sessions"]:
            if other["session_id"] == session["session_id"] or other["status"] != "scheduled":
                continue
            other_start = session_datetime(other["start"]).astimezone(now.tzinfo)
            if (
                other["student_id"] == session["student_id"]
                or other["mentor_id"] == session["mentor_id"]
            ) and intervals_overlap(
                new_start,
                session["duration_min"],
                other_start,
                other["duration_min"],
            ):
                raise AppError("invalid_request", "The requested time conflicts with another session.")
        next_start = new_start.isoformat()
        next_count = store.reschedule_counts.get(month_key, 0) + 1
        family_summary = session.get("summary_for_family")
        result = {
            "session_id": session["session_id"],
            "student_id": session["student_id"],
            "type": session["type"],
            "mentor_name": session["mentor_name"],
            "start": next_start,
            "duration_min": session["duration_min"],
            "status": session["status"],
            "summary": family_summary if family_summary else None,
        }
        record_action(store, {
            "action": "reschedule_session",
            "caller_id": caller_id,
            "role": role,
            "timestamp": now.isoformat(),
            "session_id": session["session_id"],
            "arguments": {"new_datetime": args.new_datetime},
            "result": {"start": next_start},
        })
        session["start"] = next_start
        store.reschedule_counts[month_key] = next_count
    return {"session": result}


def escalate_to_coach(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = EscalateArgs.model_validate(raw_args)
    authorize_student(store, caller_id, role, args.student_id)
    if not args.reason.strip():
        raise AppError("invalid_request", "Reason must not be empty.")
    if not args.summary.strip():
        raise AppError("invalid_request", "Summary must not be empty.")

    student = next(item for item in store.state["students"] if item["student_id"] == args.student_id)
    coach_ids = [
        coach["coach_id"] for coach in store.state["coaches"]
        if coach["coach_id"] == student.get("coach_id")
        and args.student_id in coach.get("student_ids", [])
    ]
    if not coach_ids:
        raise AppError("not_found", "The student's assigned coach could not be resolved.")
    if len(set(coach_ids)) != 1:
        raise AppError("needs_clarification", "The coach assignment is ambiguous.")

    with store.lock:
        next_number = len(store.tasks) + 1
        task = {
            "task_id": f"T-{next_number:04d}",
            "student_id": args.student_id,
            "coach_id": coach_ids[0],
            "reason": args.reason.strip(),
        }
        record_action(store, {
            "action": "escalate_to_coach",
            "caller_id": caller_id,
            "role": role,
            "timestamp": store.now().isoformat(),
            "student_id": args.student_id,
            "arguments": {"reason": args.reason.strip(), "summary": args.summary.strip()},
            "result": task,
        })
        store.tasks.append({**task, "summary": args.summary.strip()})
    return {"task": task}


def log_feedback(store: DataStore, caller_id: str, role: str, raw_args: dict) -> dict:
    args = FeedbackArgs.model_validate(raw_args)
    authorize_student(store, caller_id, role, args.student_id)
    if not args.text.strip():
        raise AppError("invalid_request", "Feedback text must not be empty.")

    with store.lock:
        next_number = len(store.feedback) + 1
        feedback = {
            "feedback_id": f"FB-{next_number:04d}",
            "student_id": args.student_id,
        }
        record_action(store, {
            "action": "log_feedback",
            "caller_id": caller_id,
            "role": role,
            "timestamp": store.now().isoformat(),
            "student_id": args.student_id,
            "arguments": {"text": args.text},
            "result": feedback,
        })
        store.feedback.append({**feedback, "text": args.text})
    return {"feedback": feedback}


def record_action(store: DataStore, entry: dict) -> None:
    try:
        store.append_action(entry)
    except OSError as exc:
        raise AppError(
            "invalid_request",
            "The action could not be recorded and was not completed.",
        ) from exc
