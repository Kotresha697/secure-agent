import os
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi import HTTPException
from pathlib import Path
from pydantic import ValidationError

from .datastore import DataStore
from .errors import AppError, error_response
from .schemas import ToolRequest
from .tool_registry import registry
from . import tools


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
store = DataStore(DATA_DIR)
app = FastAPI(title="Alcovia Secure AI Assistant Tool Layer")


def setting_enabled(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


def development_mode_enabled() -> bool:
    return setting_enabled("SECUREAGENT_DEVELOPMENT_MODE")


def reset_enabled() -> bool:
    return development_mode_enabled() and setting_enabled("SECUREAGENT_ENABLE_RESET")


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(status_code=200, content=error_response(exc.code, exc.message))


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=200,
        content=error_response("invalid_request", "The request arguments are invalid."),
    )


TOOL_FUNCTIONS = {
    "list_students": tools.list_students,
    "get_roadmap": tools.get_roadmap,
    "list_sessions": tools.list_sessions,
    "get_progress": tools.get_progress,
    "search_faqs": tools.search_faqs,
    "reschedule_session": tools.reschedule_session,
    "escalate_to_coach": tools.escalate_to_coach,
    "log_feedback": tools.log_feedback,
}


@app.get("/tools")
async def get_tools() -> dict:
    return {"tools": registry()}


@app.get("/demo-config")
async def get_demo_config() -> dict:
    if not development_mode_enabled():
        raise HTTPException(status_code=404, detail="Not found.")

    callers = [
        {"caller_id": item["student_id"], "role": "teen", "display_name": item["name"]}
        for item in store.state["students"]
    ]
    callers.extend(
        {"caller_id": item["parent_id"], "role": "parent", "display_name": item["name"]}
        for item in store.state["parents"]
    )
    callers.extend(
        {"caller_id": item["coach_id"], "role": "coach", "display_name": item["name"]}
        for item in store.state["coaches"]
    )
    return {
        "now": store.state["meta"]["now"],
        "timezone": store.state["meta"]["timezone"],
        "callers": callers,
        "reset_enabled": reset_enabled(),
    }


@app.post("/reset")
async def reset() -> dict:
    if not reset_enabled():
        raise HTTPException(status_code=404, detail="Not found.")
    store.reset()
    return {"ok": True, "data": {"reset": True}}


@app.post("/tools/{tool_name}")
async def call_tool(tool_name: str, request: Request) -> dict:
    try:
        payload = await request.json()
    except (ValueError, UnicodeDecodeError):
        raise AppError("invalid_request", "Malformed JSON request.")

    try:
        envelope = ToolRequest.model_validate(payload)
    except ValidationError:
        raise AppError("invalid_request", "The request arguments are invalid.")

    function = TOOL_FUNCTIONS.get(tool_name)
    if function is None:
        raise AppError("invalid_request", "Unknown tool name.")

    try:
        data = function(store, envelope.caller_id, envelope.role, envelope.args)
        return {"ok": True, "data": data}
    except ValidationError:
        raise AppError("invalid_request", "The request arguments are invalid.")
