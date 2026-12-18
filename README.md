# Alcovia Secure AI Assistant Tool Layer

A local FastAPI service for eight authorized tools, `GET /tools`, and test-only `POST /reset`. Source JSON is unchanged; actions mutate in-memory state and append to `actions_log.jsonl`.

## Run and test

```powershell
py -3.12 -m pip install -r requirements.txt
py -3.12 -m uvicorn app.main:app
py -3.12 -m pytest -q
```

## Data findings

Dataset: 15 students, 15 parents, 3 coaches, 14 roadmaps, 69 sessions, 57 progress entries and 24 FAQs. Parent/coach links agree across files; `ST015` lacks a roadmap. `ST011` has a leading space and lowercase name; searches normalize it. Three progress dates use `DD/MM/YYYY`, and one student ID is lowercase (`st003`); malformed/unmatched records are not silently repaired. Session `S057` is duplicated exactly and treated as ambiguous. `S006` is marked scheduled despite starting before `meta.now`. `S007` and `S008` use UTC `Z`; times are normalized for comparisons. Reschedule/refund FAQs conflict; the newest dated entries (`F017`, `F018`) are used. Internal FAQs `F020`/`F021` are coach-only.

## Decisions and limitations

- Deny by default: teens access themselves, parents linked children, coaches assigned students. A relationship must agree on both sides.
- Responses select fields explicitly; `internal_note` and `logged_by` are withheld. Progress date bounds are inclusive; malformed source dates are excluded.
- Upcoming sessions are scheduled and at/after `meta.now`; past sessions start before it. Cancelled future sessions are not in either filter.
- Rescheduling requires 12 hours' notice before the existing session, a future different time, no winter break (Dec 30–Jan 3), no overlap for the student/mentor, and at most three changes per student per month, following newest FAQ guidance.
- Mutations are in-memory and reset on restart. Use one worker; workers do not share state. `/reset` clears mutations and the action log and must not be public in production.
- Caller identity is trusted from the application boundary and checked against the dataset; this service does not implement login. Errors use only `forbidden`, `not_found`, `invalid_request`, or `needs_clarification`.
