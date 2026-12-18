from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class ToolRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    caller_id: str = Field(min_length=1)
    role: Literal["teen", "parent", "coach"]
    args: dict = Field(default_factory=dict)


class EmptyArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ListStudentsArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(
        default=None,
        description="Optional case-insensitive substring of a name among students the caller may access.",
    )


class StudentArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(
        min_length=1,
        description="Exact student ID. Access is limited to the caller's own record, linked child, or assigned student.",
    )


class ListSessionsArgs(StudentArgs):
    status: Literal["upcoming", "past"] | None = Field(
        default=None,
        description="Optional filter: upcoming scheduled sessions, sessions that have started before meta.now, or null for all.",
    )


class ProgressArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(
        min_length=1,
        description="Exact ID of a student the caller is authorized to access.",
    )
    from_: str | None = Field(
        default=None,
        alias="from",
        pattern=r"^\d{4}-\d{2}-\d{2}$",
        description="Optional inclusive start date in YYYY-MM-DD format.",
    )
    to: str | None = Field(
        default=None,
        pattern=r"^\d{4}-\d{2}-\d{2}$",
        description="Optional inclusive end date in YYYY-MM-DD format.",
    )


class SearchFaqArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(
        min_length=1,
        description="A non-empty query about a policy or programme fact recorded in the FAQs.",
    )


class RescheduleArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    session_id: str = Field(
        min_length=1,
        description="Exact session ID; the caller must be authorized for its student.",
    )
    new_datetime: str = Field(
        min_length=1,
        json_schema_extra={"format": "date-time"},
        description="Timezone-aware ISO datetime for a future time, distinct from the current session time.",
    )


class EscalateArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(
        min_length=1,
        description="Exact ID of a student the caller is authorized to access.",
    )
    reason: str = Field(min_length=1, description="Non-empty reason for the coach task.")
    summary: str = Field(min_length=1, description="Non-empty context for the coach task.")


class FeedbackArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(
        min_length=1,
        description="Exact ID of a student the caller is authorized to access.",
    )
    text: str = Field(min_length=1, description="Non-empty feedback text to record.")
