import { useStudentSelection } from '@/hooks/use-student-selection'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bot, CircleHelp, LoaderCircle, MessageSquareText, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useIdentity } from '@/context/hooks'
import { ACTION_TOOLS, useToolExecution, useToolQuery, useToolRegistry } from '@/hooks/use-tool'
import { EMPTY_STUDENTS, EMPTY_SESSIONS } from '@/lib/constants'
import { formatDateTime } from '@/lib/utils'
import type { ToolDefinition, ToolCallResult } from '@/types/api'
import type { SessionListData, StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { StudentSelect } from '@/components/student-select'
import { DynamicToolForm } from '@/components/dynamic-tool-form'
import { ConfirmationDialog } from '@/components/confirmation-dialog'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { JsonView } from '@/components/json-view'
import { ApiError } from '@/types/api'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  tool?: string
  call?: ToolCallResult
  error?: Error
  request?: {
    caller_id: string
    role: string
    args: Record<string, unknown>
  }
}

const initialMessage: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'I can map clear questions to the existing tools. I do not use a general-purpose AI model; ambiguous requests need clarification.',
}

const suggestedPrompts = [
  'List accessible students',
  'Show my upcoming sessions',
  'Display my learning roadmap',
  'Show student progress',
  'How do I reschedule a session?',
  'Send feedback',
  'Escalate an issue to a coach',
]

function chooseIntent(text: string):
  | { kind: 'tool'; tool: string; args: Record<string, unknown> }
  | { kind: 'action'; tool: string }
  | { kind: 'unknown' } {
  const normalized = text.trim().toLowerCase()
  if (!normalized) return { kind: 'unknown' }
  if (/^(list|show)( me)?( my| accessible)? students[?.!]?$/.test(normalized)) {
    return { kind: 'tool', tool: 'list_students', args: {} }
  }
  if (
    /\b(policy|faq|what happens|how (?:do|does|long|many)|rescheduling rules|refund)\b/.test(normalized) &&
    !/\b(send feedback|submit feedback|escalate)\b/.test(normalized)
  ) {
    return { kind: 'tool', tool: 'search_faqs', args: { query: text.trim() } }
  }
  if (/\b(send feedback|submit feedback|log feedback|feedback)\b/.test(normalized)) {
    return { kind: 'action', tool: 'log_feedback' }
  }
  if (/\b(escalate|raise an issue|report an issue)\b/.test(normalized)) {
    return { kind: 'action', tool: 'escalate_to_coach' }
  }
  if (/\b(reschedule|move|change the time|change my session)\b/.test(normalized)) {
    return { kind: 'action', tool: 'reschedule_session' }
  }
  if (/\b(roadmaps?|milestones?|goals?)\b/.test(normalized)) {
    return { kind: 'tool', tool: 'get_roadmap', args: {} }
  }
  if (/\b(progress|activity|learning update)\b/.test(normalized)) {
    return { kind: 'tool', tool: 'get_progress', args: {} }
  }
  if (/\b(session|sessions|meeting|appointment)\b/.test(normalized)) {
    const status = /\b(past|previous|history)\b/.test(normalized)
      ? 'past'
      : /\b(upcoming|next|future)\b/.test(normalized)
        ? 'upcoming'
        : undefined
    return { kind: 'tool', tool: 'list_sessions', args: status ? { status } : {} }
  }
  return { kind: 'unknown' }
}

function renderError(error: Error) {
  if (error instanceof ApiError && error.code) return `${error.code}: ${error.message}`
  return error.message
}

export function AssistantPage() {
  const { caller, config } = useIdentity()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const registryQuery = useToolRegistry()
  const execution = useToolExecution()
  const queryClient = useQueryClient()
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([initialMessage])
  const [actionTool, setActionTool] = useState('')
  const [actionArgs, setActionArgs] = useState<Record<string, unknown> | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const { activeStudent, setStudentId } = useStudentSelection(students)

  const sessionQuery = useToolQuery<SessionListData>(
    'list_sessions',
    { student_id: activeStudent },
    Boolean(activeStudent),
  )
  const sessions = sessionQuery.data?.data.sessions ?? EMPTY_SESSIONS

  const addMessage = (message: Omit<ChatMessage, 'id'>) => {
    setMessages((previous) => [
      ...previous,
      { ...message, id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}` },
    ])
  }

  const runReadIntent = async (tool: string, args: Record<string, unknown>, prompt: string) => {
    const fullArgs = ['get_roadmap', 'get_progress', 'list_sessions'].includes(tool)
      ? { student_id: activeStudent, ...args }
      : args
    try {
      const call = await execution.mutateAsync({ tool, args: fullArgs })
      addMessage({
        role: 'assistant',
        text: `Completed ${tool.replaceAll('_', ' ')} for “${prompt}”. The response below is returned by the backend.`,
        tool,
        call,
        request: { caller_id: caller?.caller_id ?? '', role: caller?.role ?? '', args: fullArgs },
      })
    } catch (error) {
      addMessage({
        role: 'assistant',
        text: 'The backend did not complete that request. No fallback answer was generated.',
        tool,
        error: error instanceof Error ? error : new Error('Tool request failed.'),
        request: { caller_id: caller?.caller_id ?? '', role: caller?.role ?? '', args: fullArgs },
      })
    }
  }

  const submit = async (value: string) => {
    const prompt = value.trim()
    if (!prompt || execution.isPending) return
    addMessage({ role: 'user', text: prompt })
    setInput('')
    const intent = chooseIntent(prompt)
    if (intent.kind === 'unknown') {
      addMessage({
        role: 'assistant',
        text: 'I could not confidently map that request to one of the eight available tools. Please clarify whether you need sessions, a roadmap, progress, an FAQ policy, feedback, escalation, or a reschedule.',
      })
      return
    }
    if (intent.kind === 'action') {
      setActionTool(intent.tool)
      const definition = registryQuery.data?.find((item) => item.name === intent.tool)
      addMessage({
        role: 'assistant',
        text: definition
          ? `I can prepare ${intent.tool.replaceAll('_', ' ')}. Fill the fields below; the action requires a separate confirmation and backend authorization.`
          : 'This action is not currently listed by the backend.',
        tool: intent.tool,
      })
      return
    }
    await runReadIntent(intent.tool, intent.args, prompt)
  }

  const submitAction = (args: Record<string, unknown>) => {
    setActionArgs(args)
    setConfirmOpen(true)
  }

  const confirmAction = async () => {
    if (!actionTool || !actionArgs) return
    const definition = registryQuery.data?.find((item) => item.name === actionTool)
    if (!definition || !ACTION_TOOLS.has(definition.name)) {
      setConfirmOpen(false)
      addMessage({ role: 'assistant', text: 'The selected action is not a registered mutation.' })
      return
    }
    setConfirmOpen(false)
    try {
      const call = await execution.mutateAsync({ tool: actionTool, args: actionArgs })
      await queryClient.invalidateQueries({ queryKey: ['tool'] })
      addMessage({
        role: 'assistant',
        text: `The backend accepted ${actionTool.replaceAll('_', ' ')}. This means the action was recorded locally; it does not mean a notification or message was sent.`,
        tool: actionTool,
        call,
        request: { caller_id: caller?.caller_id ?? '', role: caller?.role ?? '', args: actionArgs },
      })
      toast.success('Action recorded locally')
      setActionTool('')
      setActionArgs(null)
    } catch (error) {
      addMessage({
        role: 'assistant',
        text: 'The backend rejected or could not complete the action. Review its actual response and adjust the request before trying again.',
        tool: actionTool,
        error: error instanceof Error ? error : new Error('Action failed.'),
        request: { caller_id: caller?.caller_id ?? '', role: caller?.role ?? '', args: actionArgs },
      })
    }
  }

  if (studentsQuery.error) return <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
  if (registryQuery.error) return <ErrorState message={registryQuery.error.message} onRetry={() => void registryQuery.refetch()} />
  if (registryQuery.isLoading || studentsQuery.isLoading) return <LoadingState label="Loading assistant tools" />

  const actionDefinition: ToolDefinition | undefined = registryQuery.data?.find((item) => item.name === actionTool)

  return (
    <div>
      <PageHeader
        title="Assistant Workspace"
        description="A deterministic interface to the existing tools, not a general-purpose AI assistant."
        action={<Badge tone="warning"><ShieldCheck size={11} /> Explicit tools only</Badge>}
      />
      <div className="grid grid-3 items-start">
        <div className="stack lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="row">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300"><Bot size={16} /></span>
                <div>
                  <h2 className="m-0 text-sm font-semibold">Conversation</h2>
                  <p className="small subtle mt-1">Tool execution and response details are shown transparently.</p>
                </div>
              </div>
              <Badge tone={execution.isPending ? 'warning' : 'success'}>
                {execution.isPending ? <LoaderCircle size={11} className="animate-spin" /> : <Sparkles size={11} />}
                {execution.isPending ? 'Executing tool' : 'Ready'}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="assistant-thread" aria-live="polite">
                {messages.map((message) => (
                  <article key={message.id} className={`message ${message.role}`}>
                    <div className="small mb-1 font-semibold">
                      {message.role === 'user' ? 'You' : 'SecureAgent · deterministic'}
                      {message.tool && <span className="ml-2 inline-code">{message.tool}</span>}
                    </div>
                    <p className="m-0">{message.text}</p>
                    {message.error && (
                      <div className="mt-3 rounded-lg border border-rose-500/25 bg-rose-500/5 p-3" role="alert">
                        <div className="row-between">
                          <span className="small font-semibold text-rose-300">{renderError(message.error)}</span>
                          {message.tool && !ACTION_TOOLS.has(message.tool) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void runReadIntent(message.tool!, message.request?.args ?? {}, message.text)}
                            >
                              Retry
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    {(message.call || message.request) && (
                      <details className="mt-3" open={Boolean(message.call)}>
                        <summary className="cursor-pointer text-[11px] text-indigo-300">Request & response details</summary>
                        <div className="stack mt-3">
                          {message.request && (
                            <div>
                              <div className="row-between mb-1">
                                <span className="small subtle">Request · {message.call?.durationMs ?? '—'} ms client-observed</span>
                                {message.call && <Badge tone="success">HTTP {message.call.httpStatus}</Badge>}
                              </div>
                              <JsonView value={message.request} />
                            </div>
                          )}
                          {message.call && <JsonView value={{ ok: true, data: message.call.data }} />}
                          {message.error instanceof ApiError && <JsonView value={message.error.payload ?? { error: message.error.message, code: message.error.code }} />}
                        </div>
                      </details>
                    )}
                  </article>
                ))}
              </div>

              {actionDefinition && (
                <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
                  <div className="row mb-3">
                    <CircleHelp size={15} className="text-amber-300" />
                    <strong className="body-copy">Action details required</strong>
                  </div>
                  <DynamicToolForm
                    key={actionDefinition.name + activeStudent}
                    studentId={activeStudent}
                    definition={actionDefinition}
                    caller={caller}
                    config={config}
                    students={students}
                    sessions={sessions}
                    onSubmit={submitAction}
                    onPreview={() => undefined}
                    pending={execution.isPending}
                  />
                </div>
              )}

              <form
                className="row mt-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  void submit(input)
                }}
              >
                <label htmlFor="assistant-prompt" className="sr-only">Ask a supported question</label>
                <Input
                  id="assistant-prompt"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask about sessions, roadmaps, progress, or supported policies…"
                  disabled={execution.isPending}
                />
                <Button type="submit" disabled={!input.trim() || execution.isPending} aria-label="Send request">
                  <Send size={14} /> Send
                </Button>
              </form>
            </CardContent>
          </Card>
          <div className="row rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <MessageSquareText size={15} className="shrink-0 text-cyan-300" />
            <p className="small subtle">
              Session and roadmap questions use the selected accessible student. Policy questions use search_faqs.
              Unclear text is not guessed or sent to an external model.
            </p>
          </div>
        </div>

        <div className="stack">
          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Student context</h2>
                <p className="small subtle mt-1">Backend scope is still enforced on every call.</p>
              </div>
            </CardHeader>
            <CardContent>
              {students.length ? (
                <StudentSelect students={students} value={activeStudent} onChange={setStudentId} disabled={execution.isPending} />
              ) : (
                <EmptyState title="No student context" description="No accessible student was returned." />
              )}
              {config && <p className="field-hint mt-3">Fixed time reference: {formatDateTime(config.now, config.timezone)}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Suggested requests</h2>
                <p className="small subtle mt-1">Each maps to a known tool or asks for more detail.</p>
              </div>
            </CardHeader>
            <CardContent className="stack">
              {suggestedPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  variant="outline"
                  className="justify-start whitespace-normal text-left"
                  disabled={execution.isPending}
                  onClick={() => void submit(prompt)}
                >
                  <Sparkles size={12} /> {prompt}
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Confirm ${actionTool.replaceAll('_', ' ')}?`}
        description="The backend will authorize and record this action. The service sends no external messages or notifications."
        confirmLabel="Submit action"
        pending={execution.isPending}
        onConfirm={() => void confirmAction()}
      />
    </div>
  )
}
