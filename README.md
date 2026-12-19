# SecureAgent

SecureAgent is a local React and FastAPI dashboard for exploring student learning records and running eight role-based tools against Alcovia's synthetic dataset. Switch between 15 teens, 15 parents and 3 coaches to see how each caller's access changes. The selector simulates identity for development. It does not authenticate users.

## What you can do

| Workspace | Capabilities |
| --- | --- |
| Overview and Student Directory | Search accessible students, review session counts and select a student across pages. |
| Learning Roadmaps and Progress Analytics | Inspect goals, milestones and dated progress entries. Filter by date and chart recorded activity. |
| Session Management | Filter past and upcoming sessions, inspect family summaries and confirm reschedule requests. |
| Knowledge Base and Assistant Workspace | Search authorized FAQs and use supported prompts to invoke tools, including feedback and coach escalation. The assistant uses deterministic routing without an external model. |
| Tool Playground | Build requests from the live JSON Schemas, inspect responses and copy equivalent cURL commands. |
| Security & Permissions, Action History and Settings | Test access decisions, review successful actions observed for the active caller during the page session and inspect connection settings. |

## Architecture

1. The React and TypeScript client in [frontend/](frontend/) uses React Router for navigation and TanStack Query for caller-scoped requests. Vite forwards browser requests under `/api` to FastAPI and removes the prefix.
2. [FastAPI](app/main.py) publishes schemas through `GET /tools` and accepts `caller_id`, `role` and `args` at `POST /tools/{tool_name}`. [Authorization](app/auth.py) checks identities and relationships on the server. The client checks the response's `ok` field because tool errors can arrive with HTTP 200.
3. [The tool layer](app/tools.py) reads from an in-memory copy of [data/](data/). The browser never loads the source JSON or the action log directly.

**Read tools** include `list_students`, `get_roadmap`, `list_sessions`, `get_progress` and `search_faqs`.

**Actions** include `reschedule_session`, `escalate_to_coach` and `log_feedback`. The dashboard requires confirmation before submission. Successful actions update local state and append to `actions_log.jsonl`. No external notifications are sent.

See the [interactive API documentation](http://127.0.0.1:8000/docs) for the FastAPI endpoints. Development mode enables GET /demo-config. POST /reset additionally requires SECUREAGENT_ENABLE_RESET=1.

## Start locally

Use Python 3.12, Node.js 20.19+ or 22.12+ and npm. Run both PowerShell terminals from the repository root. The installation steps are needed on first setup.

### Terminal 1 — FastAPI

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:SECUREAGENT_DEVELOPMENT_MODE = "1"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Terminal 2 — React dashboard

```powershell
Set-Location frontend
npm ci
$env:SECUREAGENT_API_URL = "http://127.0.0.1:8000"
$env:VITE_API_BASE_URL = "/api"
npm run dev -- --port 5173 --strictPort
```

Open [the dashboard](http://localhost:5173/) and select coach Ritu Saxena to explore five assigned students. If the selector is empty, check [demo configuration](http://localhost:5173/api/demo-config) for 33 callers. A 404 can indicate that FastAPI started without development mode. The [tool registry](http://localhost:5173/api/tools) is available even when the selector is disabled.

The reset endpoint is disabled by default. See [frontend setup](frontend/README.md) for optional reset flags and proxy settings. Keep the demo local. Starting the API, resetting state or running the backend tests clears the local action log. Copy it first if you need to keep it.

## Tests and production build

Run from the repository root after setup.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
Set-Location frontend
npm test
npm run lint
npm run build
```

The suites cover 41 backend tests and 14 frontend tests. The build type-checks the frontend and writes static files to `frontend/dist/`. A separately hosted build needs a same-origin proxy for `/api`.

## Data findings

Dataset: 15 students, 15 parents, 3 coaches, 14 roadmaps, 69 sessions, 57 progress entries and 24 FAQs. Parent/coach links agree across files; `ST015` lacks a roadmap. `ST011` has a leading space and lowercase name; searches normalize it. Three progress dates use `DD/MM/YYYY`, and one student ID is lowercase (`st003`); malformed/unmatched records are not silently repaired. Session `S057` is duplicated exactly and treated as ambiguous. `S006` is marked scheduled despite starting before `meta.now`. `S007` and `S008` use UTC `Z`; times are normalized for comparisons. Reschedule/refund FAQs conflict; the newest dated entries (`F017`, `F018`) are used. Internal FAQs `F020`/`F021` are coach-only.

## Decisions and limitations

- Deny by default: teens access themselves, parents linked children, coaches assigned students. A relationship must agree on both sides.
- Responses select fields explicitly; `internal_note` and `logged_by` are withheld. Progress date bounds are inclusive; malformed source dates are excluded.
- Upcoming sessions are scheduled and at/after `meta.now`; past sessions start before it. Cancelled future sessions are not in either filter.
- Rescheduling requires 12 hours' notice before the existing session, a future different time, no winter break (Dec 30–Jan 3), no overlap for the student/mentor, and at most three changes per student per month, following newest FAQ guidance.
- Mutations are in-memory and reset on restart. Use one worker; workers do not share state. `/reset` clears mutations and the action log and must not be public in production.
- Caller identity is trusted from the application boundary and checked against the dataset; this service does not implement login. Errors use only `forbidden`, `not_found`, `invalid_request`, or `needs_clarification`.
