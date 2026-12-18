# SecureAgent – Secure AI Assistant Tool Layer

A lightweight FastAPI backend designed for secure tool execution, role-based authorization, intelligent FAQ retrieval, and safe action management in AI assistant applications.

**Tech Stack:** Python | FastAPI | Pydantic | Uvicorn | Pytest | JSON

**Testing:** 39 passing tests | 8/8 sample responses matched

## Key Features

- Eight tools for student records, roadmaps, sessions, progress, FAQs, rescheduling, escalation, and feedback.
- Role-based access control for teens, parents, and coaches.
- Privacy enforcement and sensitive data protection.
- FAQ retrieval and conflict resolution.
- Safe session rescheduling with policy validation.
- Action logging and application state management.

## Architecture

```text
Client / AI Assistant
         |
     FastAPI
         |
 Request Validation
         |
 Authorization Layer
         |
   Tool Execution
         |
 JSON Data / Action Log
```

## Project Structure

```text
SecureAgent/
├── app/                 # API and business logic
├── data/                # Original dataset
├── tests/               # Automated tests
├── requirements.txt     # Dependencies
├── .gitignore
└── README.md
```

## Getting Started

```bash
py -3.12 -m pip install -r requirements.txt
py -3.12 -m uvicorn app.main:app
py -3.12 -m pytest -q
```

**API Documentation:** http://127.0.0.1:8000/docs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tools` | Discover available tools |
| POST | `/tools/{tool_name}` | Execute a tool |
| POST | `/reset` | Restore original state |

## Dataset Findings

| Finding | Handling |
|---|---|
| Missing roadmap for ST015 | Return not_found |
| Inconsistent student name | Normalize name searches |
| Malformed progress dates and IDs | Exclude invalid or unmatched records |
| Duplicate session S057 | Handle as ambiguous |
| Inconsistent session status | Evaluate using meta.now |
| Different timestamp formats | Normalize timestamps |
| Conflicting FAQs | Prioritize newer dated entries |
| Internal FAQs | Restrict to authorized coaches |

## Design Decisions

- Deny-by-default authorization with bidirectional relationship validation.
- Explicit response field selection to protect sensitive information.
- Fixed-time evaluation using `meta.json`.
- Rescheduling enforces 12-hour notice, future dates, winter-break restrictions, conflict checks, and monthly limits.
- Successful actions update in-memory state and append to `actions_log.jsonl`.
- Standardized error responses and deterministic tool execution.
- Single-worker execution with upstream caller authentication and a test-only reset endpoint.

## Testing and Validation

39 automated tests cover authorization, privacy, API responses, FAQ relevance, scheduling conflicts, action logging, and state restoration.

All eight provided sample responses match exactly, and the original dataset remains unchanged.
