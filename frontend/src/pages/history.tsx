import { useState } from 'react'
import { useActivity } from '@/context/hooks'
import { ACTION_TOOLS } from '@/hooks/use-tool'
import { PageHeader, EmptyState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ConfirmationDialog } from '@/components/confirmation-dialog'
import { JsonView } from '@/components/json-view'
import { formatDateTime } from '@/lib/utils'

export function HistoryPage() {
  const { activity, clearActivity } = useActivity()
  const [confirmClear, setConfirmClear] = useState(false)
  const actions = activity.filter((entry) => ACTION_TOOLS.has(entry.tool) && entry.success)

  return (
    <div>
      <PageHeader
        title="Action History"
        description="Successful actions for this caller in this frontend session. This is not a backend audit feed."
        action={
          <Button variant="outline" disabled={activity.length === 0} onClick={() => setConfirmClear(true)}>
            Clear history for all callers
          </Button>
        }
      />
      {actions.length === 0 ? (
        <Card>
          <EmptyState
            title="No successful actions observed"
            description="Confirmed reschedules, feedback submissions, and escalations accepted by the backend appear here."
          />
        </Card>
      ) : (
        <div className="stack">
          {actions.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <div className="row">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300">
                    <span className="status-dot" />
                  </span>
                  <div>
                    <h2 className="m-0 text-sm font-semibold">{entry.tool.replaceAll('_', ' ')}</h2>
                    <p className="small subtle mt-1">
                      {entry.caller.role} · {entry.caller.display_name} · {entry.caller.caller_id}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <Badge tone="success">Backend accepted</Badge>
                  <p className="small subtle mt-2">{entry.durationMs ?? '—'} ms · client measured</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="row-between wrap mb-3">
                  <span className="small subtle">
                    Client observed · {formatDateTime(entry.observedAt)}
                  </span>
                  <span className="small subtle">HTTP {entry.httpStatus ?? '—'}</span>
                </div>
                <details>
                  <summary className="cursor-pointer text-xs font-semibold text-indigo-300">
                    Expand request and response
                  </summary>
                  <div className="grid grid-2 mt-3">
                    <div className="stack">
                      <strong className="small">Request arguments</strong>
                      <JsonView value={{
                        caller_id: entry.caller.caller_id,
                        role: entry.caller.role,
                        args: entry.args,
                      }} />
                    </div>
                    <div className="stack">
                      <strong className="small">Actual response data</strong>
                      <JsonView value={{ ok: true, data: entry.data }} />
                    </div>
                  </div>
                </details>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <p className="small subtle mt-4">
        This list exists only in React memory for the current browser session. It cannot read actions_log.jsonl or enumerate backend history.
      </p>
      <ConfirmationDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear frontend session history?"
        description="This clears observed activity for all callers in this browser session; it does not change backend records."
        confirmLabel="Clear history"
        onConfirm={() => {
          clearActivity()
          setConfirmClear(false)
        }}
      />
    </div>
  )
}
