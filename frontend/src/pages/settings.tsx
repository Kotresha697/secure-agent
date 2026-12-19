import { MonitorCog, Moon, Sun, TerminalSquare } from 'lucide-react'
import { useIdentity, useTheme } from '@/context/hooks'
import { apiBaseUrl } from '@/services/api'
import { PageHeader } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export function SettingsPage() {
  const { config } = useIdentity()
  const { theme, setTheme } = useTheme()
  const resetVisible = import.meta.env.VITE_ENABLE_RESET === 'true' && config?.reset_enabled === true

  return (
    <div>
      <PageHeader title="Settings" description="Local development preferences and backend connection details." />
      <div className="grid grid-2">
        <Card>
          <CardHeader>
            <div className="row">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300"><MonitorCog size={15} /></span>
              <div>
                <h2 className="m-0 text-sm font-semibold">Appearance</h2>
                <p className="small subtle mt-1">Theme preference is stored in this browser.</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="row wrap">
            <Button variant={theme === 'dark' ? 'default' : 'outline'} onClick={() => setTheme('dark')}>
              <Moon size={14} /> Dark
            </Button>
            <Button variant={theme === 'light' ? 'default' : 'outline'} onClick={() => setTheme('light')}>
              <Sun size={14} /> Light
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="row">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300"><TerminalSquare size={15} /></span>
              <div>
                <h2 className="m-0 text-sm font-semibold">Backend connection</h2>
                <p className="small subtle mt-1">Configured frontend API base</p>
              </div>
            </div>
            <Badge tone={config ? 'success' : 'warning'}>{config ? 'Connected' : 'Unavailable'}</Badge>
          </CardHeader>
          <CardContent className="stack">
            <div className="row-between"><span className="small subtle">API base</span><code>{apiBaseUrl()}</code></div>
            <div className="row-between"><span className="small subtle">Assignment time</span><code>{config?.now ?? 'Unavailable'}</code></div>
            <div className="row-between"><span className="small subtle">Timezone</span><code>{config?.timezone ?? 'Unavailable'}</code></div>
            <p className="small subtle">The Vite development proxy forwards <code>/api</code> to FastAPI. No CORS configuration is added.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Development identity mode</h2>
              <p className="small subtle mt-1">The top-bar selector uses only minimal caller metadata from the development-only backend endpoint.</p>
            </div>
            <Badge tone="warning">Not authentication</Badge>
          </CardHeader>
          <CardContent className="stack">
            <p className="body-copy subtle">
              Every tool call still supplies the selected caller identity to FastAPI, where role and student authorization are checked. Do not expose this demo selector as a production login flow.
            </p>
            <pre className="json-block">{'$env:SECUREAGENT_DEVELOPMENT_MODE="1"\npy -m uvicorn app.main:app\n\n# In frontend/\nnpm run dev'}</pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Development reset</h2>
              <p className="small subtle mt-1">Resets in-memory mutations and clears the backend action log.</p>
            </div>
            <Badge tone={resetVisible ? 'warning' : 'neutral'}>{resetVisible ? 'Opted in' : 'Disabled'}</Badge>
          </CardHeader>
          <CardContent className="stack">
            <p className="body-copy subtle">
              Reset is hidden unless the backend is in development mode with reset explicitly enabled and the frontend has opted in. It is not a production feature.
            </p>
            <pre className="json-block">{'$env:SECUREAGENT_DEVELOPMENT_MODE="1"\n$env:SECUREAGENT_ENABLE_RESET="1"\n$env:VITE_ENABLE_RESET="true" # set before starting Vite'}</pre>
            <p className="small text-amber-300">
              Enabling reset is destructive to local demo state and clears actions_log.jsonl. Use synthetic data only.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
