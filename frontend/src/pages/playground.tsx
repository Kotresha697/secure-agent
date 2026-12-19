import { useStudentSelection } from '@/hooks/use-student-selection'
import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Braces, Clipboard, ClipboardCheck, Code2, Play, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useIdentity } from '@/context/hooks'
import { EMPTY_SESSIONS, EMPTY_STUDENTS } from '@/lib/constants'
import { ACTION_TOOLS, useToolExecution, useToolQuery, useToolRegistry } from '@/hooks/use-tool'
import { apiRequestUrl, apiBaseUrl } from '@/services/api'
import { copyText, toPrettyJson } from '@/lib/utils'
import type { ToolCallResult } from '@/types/api'
import type { SessionListData, StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { DynamicToolForm } from '@/components/dynamic-tool-form'
import { StudentSelect } from '@/components/student-select'
import { ConfirmationDialog } from '@/components/confirmation-dialog'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { JsonView } from '@/components/json-view'
import { ApiError } from '@/types/api'

interface Outcome {
  result?: ToolCallResult
  error?: Error
}

export function PlaygroundPage() {
  const { caller, config } = useIdentity()
  const registryQuery = useToolRegistry()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const [selectedTool, setSelectedTool] = useState('')
  const [previewArgs, setPreviewArgs] = useState<Record<string, unknown>>({})
  const [pendingArgs, setPendingArgs] = useState<Record<string, unknown> | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [copied, setCopied] = useState<'request' | 'response' | 'curl' | null>(null)
  const execution = useToolExecution()
  const queryClient = useQueryClient()

  const { activeStudent, setStudentId } = useStudentSelection(students)

  const sessionQuery = useToolQuery<SessionListData>(
    'list_sessions',
    { student_id: activeStudent },
    Boolean(activeStudent),
  )
  const sessions = sessionQuery.data?.data.sessions ?? EMPTY_SESSIONS
  const activeTool = registryQuery.data?.some((item) => item.name === selectedTool)
    ? selectedTool
    : registryQuery.data?.[0]?.name ?? ''
  const definition = registryQuery.data?.find((item) => item.name === activeTool)
  const action = Boolean(definition && ACTION_TOOLS.has(definition.name))
  const requestEnvelope = useMemo(
    () => caller
      ? { caller_id: caller.caller_id, role: caller.role, args: previewArgs }
      : { caller_id: '', role: '', args: previewArgs },
    [caller, previewArgs],
  )
  const responseEnvelope = outcome?.result
    ? { ok: true, data: outcome.result.data }
    : outcome?.error instanceof ApiError
      ? outcome.error.payload ?? { ok: false, error: { code: outcome.error.code, message: outcome.error.message } }
      : outcome?.error
        ? { ok: false, error: { message: outcome.error.message } }
        : null
  const curlCommand = definition
    ? `curl -X POST '${apiRequestUrl(`/tools/${encodeURIComponent(definition.name)}`)}' -H 'Content-Type: application/json' --data-raw '${toPrettyJson(requestEnvelope).replaceAll("'", "'\\''")}'`
    : ''

  const run = useCallback(async (tool: string, args: Record<string, unknown>) => {
    setOutcome(null)
    try {
      const result = await execution.mutateAsync({ tool, args })
      setOutcome({ result })
      if (ACTION_TOOLS.has(tool)) {
        await queryClient.invalidateQueries({ queryKey: ['tool'] })
        toast.success('Action accepted by backend', { description: 'This confirms a local state change only; no external notification was sent.' })
      }
    } catch (error) {
      setOutcome({ error: error instanceof Error ? error : new Error('The request failed.') })
    }
  }, [execution, queryClient])

  const submitTool = (args: Record<string, unknown>) => {
    if (!definition) return
    setPreviewArgs(args)
    if (ACTION_TOOLS.has(definition.name)) {
      setPendingArgs(args)
      setConfirmOpen(true)
    } else {
      void run(definition.name, args)
    }
  }

  const copy = async (target: 'request' | 'response' | 'curl', text: string) => {
    try {
      await copyText(text)
      setCopied(target)
      window.setTimeout(() => setCopied(null), 1500)
      toast.success(`${target === 'curl' ? 'cURL command' : `${target} JSON`} copied`)
    } catch (error) {
      toast.error('Copy failed', { description: error instanceof Error ? error.message : 'Clipboard unavailable.' })
    }
  }

  if (studentsQuery.error) return <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
  if (registryQuery.isLoading) return <LoadingState label="Loading the live tool registry" />
  if (registryQuery.error) {
    return <ErrorState message={registryQuery.error.message} onRetry={() => void registryQuery.refetch()} />
  }
  if (!definition) {
    return <Card><EmptyState title="No tools registered" description="GET /tools returned no tool definitions." /></Card>
  }

  return (
    <div>
      <PageHeader
        title="Tool Playground"
        description="Inspect live schemas and send requests through the same authorization checks used by the backend."
        action={<Badge tone="accent">{registryQuery.data?.length ?? 0} registry tools</Badge>}
      />
      <div className="grid grid-2 items-start">
        <div className="stack">
          <Card>
            <CardHeader>
              <div className="row">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300"><Braces size={15} /></span>
                <div>
                  <h2 className="m-0 text-sm font-semibold">Request builder</h2>
                  <p className="small subtle mt-1">Schema-driven inputs · {apiBaseUrl()}</p>
                </div>
              </div>
              {action && <Badge tone="warning">Confirmation required</Badge>}
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <StudentSelect
                  students={students}
                  value={activeStudent}
                  disabled={execution.isPending}
                  onChange={(id) => { setStudentId(id); setOutcome(null) }}
                  label="Student context"
                />
              </div>
              <div className="field mb-4">
                <label className="field-label" htmlFor="tool-selector">Available tool</label>
                <Select
                  id="tool-selector"
                  disabled={execution.isPending}
                  value={activeTool}
                  onChange={(event) => {
                    setSelectedTool(event.target.value)
                    setPreviewArgs({})
                    setOutcome(null)
                  }}
                >
                  {registryQuery.data?.map((tool) => <option value={tool.name} key={tool.name}>{tool.name}</option>)}
                </Select>
              </div>
              <h3 className="m-0 text-[13px] font-semibold">{definition.name}</h3>
              <p className="body-copy subtle mt-2">{definition.description}</p>
              <hr className="divider my-4" />
              {studentsQuery.isLoading ? (
                <p className="small subtle">Loading the caller’s accessible student choices…</p>
              ) : (
                <DynamicToolForm
                  key={definition.name + activeStudent}
                  studentId={activeStudent}
                  definition={definition}
                  caller={caller}
                  config={config}
                  students={students}
                  sessions={sessions}
                  onSubmit={submitTool}
                  onPreview={setPreviewArgs}
                  pending={execution.isPending}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Argument JSON Schema</h2>
                <p className="small subtle mt-1">Loaded from GET /tools; not inferred by the frontend.</p>
              </div>
              <Code2 size={15} className="text-[var(--muted)]" />
            </CardHeader>
            <CardContent><JsonView value={definition.parameters} /></CardContent>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Request JSON</h2>
                <p className="small subtle mt-1">Caller identity and live form values</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void copy('request', toPrettyJson(requestEnvelope))}>
                {copied === 'request' ? <ClipboardCheck size={13} /> : <Clipboard size={13} />} Copy
              </Button>
            </CardHeader>
            <CardContent><JsonView value={requestEnvelope} /></CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Response</h2>
                <p className="small subtle mt-1">Actual API envelope and client-observed duration</p>
              </div>
              {responseEnvelope !== null && (
                <Button variant="ghost" size="sm" onClick={() => void copy('response', toPrettyJson(responseEnvelope))}>
                  {copied === 'response' ? <ClipboardCheck size={13} /> : <Clipboard size={13} />} Copy
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {outcome ? (
                <>
                  <div className="row wrap mb-3">
                    <Badge tone={outcome.error ? 'danger' : 'success'}>
                      HTTP {outcome.result?.httpStatus ?? (outcome.error instanceof ApiError ? outcome.error.status ?? '—' : '—')}
                    </Badge>
                    <Badge tone={outcome.error ? 'danger' : 'success'}>
                      {outcome.error instanceof ApiError
                        ? outcome.error.kind === 'application'
                          ? `rejected · ${outcome.error.code ?? 'application error'}`
                          : outcome.error.kind
                        : outcome.error
                          ? 'request failed'
                          : 'success'}
                    </Badge>
                    <span className="small subtle">
                      {outcome.result?.durationMs ?? (outcome.error instanceof ApiError ? outcome.error.durationMs : null) ?? '—'} ms · client measured
                    </span>
                  </div>
                  <JsonView value={responseEnvelope} />
                </>
              ) : (
                <EmptyState title="No response yet" description="Run a request to inspect its real response and measured duration." icon={<Play size={17} />} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Copyable cURL</h2>
                <p className="small subtle mt-1">POSIX shell syntax; uses the current API origin/base URL.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void copy('curl', curlCommand)}>
                {copied === 'curl' ? <ClipboardCheck size={13} /> : <Clipboard size={13} />} Copy
              </Button>
            </CardHeader>
            <CardContent><pre className="json-block">{curlCommand}</pre></CardContent>
          </Card>

          <div className="row rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <ShieldCheck size={15} className="text-emerald-300" />
            <p className="small subtle">
              The frontend identity selector is a demo convenience, not authentication. The backend validates every call.
            </p>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Confirm ${definition.name.replaceAll('_', ' ')}?`}
        description="This action changes local backend state and is logged. It does not send notifications or messages."
        confirmLabel="Run action"
        pending={execution.isPending}
        onConfirm={() => {
          setConfirmOpen(false)
          if (pendingArgs) void run(definition.name, pendingArgs)
        }}
      />
    </div>
  )
}
