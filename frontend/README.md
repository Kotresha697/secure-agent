# SecureAgent Dashboard

Local React dashboard for the existing FastAPI tool layer. It does not bundle `data/`, implement authentication, or call an external LLM/service. The caller selector is a development demo only; the backend remains responsible for authorization.

## Start locally

In a PowerShell terminal at the repository root, start the API with the demo selector enabled:

```powershell
$env:SECUREAGENT_DEVELOPMENT_MODE="1"
py -3.12 -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
Set-Location frontend
$env:SECUREAGENT_API_URL="http://127.0.0.1:8000"
$env:VITE_API_BASE_URL="/api"
npm run dev -- --port 5173 --strictPort
```

Run `npm ci` in `frontend` first if dependencies are missing. Open http://localhost:5173/. Vite proxies `/api` to FastAPI, so no local CORS changes are needed. If port 8000 is occupied, change both the Uvicorn port and the port in `SECUREAGENT_API_URL`. Keep the browser base at `/api`.

Check http://localhost:5173/api/demo-config for 33 synthetic callers. The public registry can show all eight tools even when the identity endpoint returns 404. In that case verify development mode in the terminal that started FastAPI and the proxy target in the terminal that started Vite. The UI retries failed identity discovery every five seconds. Restarting the existing backend clears in-memory changes and its local action log.

The dashboard restores a valid caller for the tab or selects the first returned identity. Student choices are checked against `list_students` and carried between pages. Actions are shown for the active caller in the current page session and disappear on reload.

## Optional reset control

The backend reset endpoint is disabled unless both development mode and reset are explicitly enabled. To turn on its UI control, set the backend variables above plus the following before starting each process:

```powershell
$env:SECUREAGENT_ENABLE_RESET="1"
$env:VITE_ENABLE_RESET="true"
```

The reset clears in-memory mutations and `actions_log.jsonl`. It is only for synthetic local development data. The frontend additionally requires explicit confirmation, but the backend flag is the actual access gate.

## Checks

```powershell
npm run type-check
npm run lint
npm run test
npm run build
```

The UI discovers tool names and argument JSON Schemas from `GET /tools`; the client renders responses generically. Mutations require confirmation, are never automatically retried, and are refreshed from the API only after success. Read-only calls may retry one network or server error. Dashboard statistics use returned records; action history and timestamps are explicitly limited to this browser session.
