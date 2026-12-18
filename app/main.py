from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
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


@app.post("/reset")
async def reset() -> dict:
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
