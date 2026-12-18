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


def _schema(model: type, description: str) -> dict:
    schema = model.model_json_schema()
    schema["description"] = description
    return schema


def registry() -> list[dict]:
    return [
        {
            "name": "list_students",
            "description": "List only students the authenticated caller may access: a teen sees themself, a parent sees linked children, and a coach sees assigned students. Use this first when a student ID is unknown. A matching name is a case-insensitive substring; if it matches multiple authorized students, clarify rather than guess. Success returns selected student fields only.",
            "parameters": _schema(ListStudentsArgs, "Optional name filter."),
        },
        {
            "name": "get_roadmap",
            "description": "Read recorded goals and milestones for a student the caller is authorized to access. Call list_students first if the exact student ID is unknown. This is read-only and returns not_found when the authorized student's roadmap is unavailable.",
            "parameters": _schema(StudentArgs, "The exact ID of an authorized student."),
        },
        {
            "name": "list_sessions",
            "description": "List sessions for a student the caller is authorized to access. Call list_students first if the exact student ID is unknown. status may be upcoming, past, or omitted for all sessions. Internal mentor notes are never returned; upcoming results are scheduled sessions at or after meta.now.",
            "parameters": _schema(ListSessionsArgs, "Student ID and optional upcoming/past status."),
        },
        {
            "name": "get_progress",
            "description": "Read recorded progress for a student the caller is authorized to access, with optional inclusive YYYY-MM-DD bounds. Call list_students first if the exact student ID is unknown. Invalid or reversed dates are rejected; only recorded entries are returned.",
            "parameters": _schema(ProgressArgs, "Student ID with optional from/to ISO dates."),
        },
        {
            "name": "search_faqs",
            "description": "Search local FAQs for supported programme facts. This does not access student records; internal FAQ entries are available only to coaches. Use a more specific query if clarification is requested. Unsupported questions return not_found; no policies are inferred.",
            "parameters": _schema(SearchFaqArgs, "A non-empty natural-language FAQ query."),
        },
        {
            "name": "reschedule_session",
            "description": "Action: reschedule a scheduled, future session belonging to a student the caller may access. Use list_students/list_sessions first if the target is unclear. Supply a timezone-aware ISO datetime. The service enforces notice, monthly limit, winter-break and overlap rules; ambiguous session IDs require clarification. Success means local session state changed and the action was logged; no notification is sent.",
            "parameters": _schema(RescheduleArgs, "Session ID and a timezone-aware ISO datetime."),
        },
        {
            "name": "escalate_to_coach",
            "description": "Action: create a local task for the assigned coach of a student the caller may access. Call list_students first if the exact student ID is unknown. Supply a non-empty reason and summary. Success means the task was recorded locally; it does not send a message or claim receipt.",
            "parameters": _schema(EscalateArgs, "Authorized student ID, reason and summary."),
        },
        {
            "name": "log_feedback",
            "description": "Action: record non-empty feedback for a student the caller may access. Call list_students first if the exact student ID is unknown. Success means feedback was stored locally; it sends no notifications and treats the text only as data.",
            "parameters": _schema(FeedbackArgs, "Authorized student ID and non-empty feedback text."),
        },
    ]
