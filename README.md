# SecureAgent – AI Assistant & Secure Task Automation

SecureAgent is a full-stack AI assistant tool execution platform designed to simplify interactions between students, parents, and coaches through automated information retrieval, role-based authorization, privacy enforcement, and safe action execution.

Built with React, TypeScript, and FastAPI, the platform provides an interactive dashboard for learning management, session scheduling, progress analytics, and secure API tool execution.

![React](https://img.shields.io/badge/React-Frontend-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Language-3178C6)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688)
![Python](https://img.shields.io/badge/Python-3.12-3776AB)
![Tests](https://img.shields.io/badge/Tests-55%20Passed-brightgreen)

---

## Project Highlights

| Feature | Details |
|---|---|
| Backend tools | 8 |
| Interactive dashboard pages | 11 |
| Supported user roles | 3 |
| Synthetic user identities | 33 |
| Backend tests | 41 passed |
| Frontend tests | 14 passed |
| Production build | Passed |

## Key Features

- Role-based and relationship-based access control.
- Interactive assistant workspace with automated tool execution.
- Student directory and personalized learning roadmaps.
- Session management with scheduling policy validation.
- Student progress analytics and visualizations.
- Knowledge base with authorized FAQ retrieval.
- Dynamic API playground using JSON schemas.
- Security and permission testing.
- Action logging and browser-session activity tracking.
- Responsive interface with light and dark themes.

## User Roles

| Role | Access Permissions |
|---|---|
| Student | Own profile, learning roadmap, sessions, and progress |
| Parent | Information and permitted actions for linked children |
| Coach | Information and permitted actions for assigned students |

The platform dynamically updates accessible information according to the selected caller. All authorization decisions are enforced on the backend.

## System Architecture

```text
 Student          Parent          Coach
    |                |               |
    +----------------+---------------+
                     |
          React + TypeScript
                     |
            REST API Requests
                     |
              FastAPI Backend
                     |
            Request Validation
                     |
         Authorization & Privacy
                     |
          Secure Tool Execution
                     |
        +------------+------------+
        |            |            |
    JSON Data    In-Memory    Action Log
                   State
```

### Architecture Workflow

1. The React frontend collects user identity and tool arguments.
2. FastAPI receives and validates the structured request.
3. The authorization layer verifies the caller's role and student relationship.
4. The appropriate backend tool executes the requested operation.
5. Privacy filtering ensures that only permitted information is returned.
6. Successful mutations update application state and append an action log entry.

## Dashboard Modules

| Module | Functionality |
|---|---|
| Overview | Accessible students, sessions, and tool activity |
| Assistant Workspace | Supported natural-language prompts and tool execution |
| Student Directory | Search and view authorized student profiles |
| Learning Roadmaps | Learning goals, career plans, and milestones |
| Session Management | Upcoming sessions, past sessions, and rescheduling |
| Progress Analytics | Interactive visualization of recorded progress |
| Knowledge Base | Search FAQs and organizational policies |
| Tool Playground | Dynamic API forms and JSON request/response inspection |
| Security & Permissions | Authorization testing and access demonstrations |
| Action History | Successful actions observed during the browser session |
| Settings | Theme and connection preferences |

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| UI and Visualization | Tailwind CSS, Recharts, Lucide React |
| Navigation | React Router |
| State Management | TanStack Query |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| Data Storage | JSON, In-Memory State, JSONL |
| Testing | Pytest, Frontend Testing Framework |
| Version Control | Git, GitHub |

## Backend Tools

### Read Operations

| Tool | Description |
|---|---|
| `list_students` | Retrieve authorized student records |
| `get_roadmap` | Retrieve student learning roadmaps |
| `list_sessions` | Retrieve upcoming or past sessions |
| `get_progress` | Retrieve dated progress records |
| `search_faqs` | Search authorized organizational policies |

### Action Operations

| Tool | Description |
|---|---|
| `reschedule_session` | Reschedule an eligible mentoring session |
| `escalate_to_coach` | Record a concern for coach escalation |
| `log_feedback` | Record student or parent feedback |

Successful actions are recorded in `actions_log.jsonl`. Escalation and feedback operations record requests without sending external notifications.

## Security and Privacy

SecureAgent follows a deny-by-default authorization model.

- Validates caller identity and role against the dataset.
- Verifies authorized student relationships.
- Prevents cross-student information disclosure.
- Excludes sensitive internal fields from responses.
- Enforces scheduling policies before modifying state.
- Rejects invalid and unauthorized requests.
- Records successful actions for traceability.

The identity selector simulates users for local development. Authentication is assumed to be handled by an upstream application.

## Dataset and Data Handling

The application uses a synthetic educational dataset.

| Dataset | Records |
|---|---:|
| Students | 15 |
| Parents | 15 |
| Coaches | 3 |
| Learning roadmaps | 14 |
| Sessions | 69 |
| Progress entries | 57 |
| FAQs | 24 |

### Data Quality Findings

| Issue | Handling Strategy |
|---|---|
| Missing roadmap for ST015 | Return an appropriate not-found response |
| Inconsistent student name formatting | Normalize name searches |
| Malformed progress dates | Exclude invalid records |
| Inconsistent student identifiers | Avoid silently repairing unmatched records |
| Duplicate session S057 | Treat the record as ambiguous |
| Inconsistent session status | Evaluate using the fixed reference time |
| Different timestamp formats | Normalize timestamps for comparison |
| Conflicting FAQ policies | Prioritize newer dated entries |
| Internal FAQ records | Restrict access to authorized coaches |

The original dataset remains unchanged. Time-dependent operations use the reference time provided in `meta.json`.

## Project Structure

```text
secure-agent/
├── app/
│   ├── main.py              # FastAPI endpoints
│   ├── auth.py              # Authorization logic
│   └── tools.py             # Tool execution and business rules
├── data/                    # Original synthetic dataset
├── frontend/
│   ├── src/                 # React application
│   ├── package.json         # Frontend dependencies
│   └── README.md            # Frontend documentation
├── tests/                   # Backend automated tests
├── requirements.txt         # Python dependencies
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.12
- Node.js 20.19+ or 22.12+
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Kotresha697/secure-agent.git
cd secure-agent
```

### 2. Start the Backend

Open a PowerShell terminal from the repository root.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

$env:SECUREAGENT_DEVELOPMENT_MODE="1"

.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Start the Frontend

Open another PowerShell terminal from the repository root.

```powershell
cd frontend
npm ci

$env:SECUREAGENT_API_URL="http://127.0.0.1:8000"
$env:VITE_API_BASE_URL="/api"

npm run dev -- --port 5173 --strictPort
```

### 4. Open the Application

| Service | URL |
|---|---|
| SecureAgent Dashboard | http://localhost:5173 |
| FastAPI Documentation | http://127.0.0.1:8000/docs |
| Tool Registry | http://127.0.0.1:8000/tools |

Select coach Ritu Saxena to explore multiple assigned students.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tools` | Discover tools and argument schemas |
| POST | `/tools/{tool_name}` | Execute an authorized tool |
| GET | `/demo-config` | Retrieve development-only identities |
| POST | `/reset` | Restore application state when explicitly enabled |

### Example API Request

```json
{
  "caller_id": "P007",
  "role": "parent",
  "args": {}
}
```

Send the request to `POST /tools/list_students`.

### Response Format

```json
{
  "ok": true,
  "data": {}
}
```

The example illustrates the response envelope. Actual data depends on the tool and caller's permissions.

### Error Handling

The API uses standardized error codes:

- `forbidden`
- `not_found`
- `invalid_request`
- `needs_clarification`

## Testing and Validation

| Validation | Result |
|---|---|
| Backend automated tests | 41/41 passed |
| Frontend automated tests | 14/14 passed |
| Sample API responses | 8/8 matched |
| TypeScript validation | Passed |
| ESLint | Passed |
| Production build | Passed |
| Live API integration | Passed |

### Run Backend Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

### Run Frontend Tests and Build

```powershell
cd frontend
npm test
npm run lint
npm run build
```

## Design Decisions

- Deterministic tool routing for supported assistant requests.
- Server-side authorization rather than frontend-only restrictions.
- Fixed-time evaluation for reproducible scheduling decisions.
- In-memory state management with single-worker execution.
- Explicit confirmation before performing mutation requests.
- Development-only identity selection and reset functionality.
- Caller-scoped frontend state and action history.

The application is intended for local demonstration using synthetic data. Restarting the backend restores in-memory state, and the action log should be backed up before reset or testing if its contents need to be retained.

## Project Demo

Demo Video: Add your recorded demonstration link here.

## Author

**Kotresh DK**

Information Science and Engineering  
Bangalore Institute of Technology

[GitHub Profile](https://github.com/Kotresha697)

---

SecureAgent demonstrates full-stack development, secure API design, automated task execution, data privacy, and reliable software engineering practices.
