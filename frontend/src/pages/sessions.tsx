import { useStudentSelection } from '@/hooks/use-student-selection'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Clock3, Eye, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useIdentity } from '@/context/hooks'
import { useToolExecution, useToolQuery } from '@/hooks/use-tool'
import { dateTimeLocalToIso, formatDateTime } from '@/lib/utils'
import type { Session, SessionListData, StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { StudentSelect } from '@/components/student-select'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ConfirmationDialog } from '@/components/confirmation-dialog'
import { ApiError } from '@/types/api'
import { EMPTY_STUDENTS } from '@/lib/constants'

const rescheduleSchema = z.object({
  newDateTime: z.string().min(1, 'Choose a proposed date and time.'),
})

type RescheduleForm = z.infer<typeof rescheduleSchema>

export function SessionsPage() {
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const { activeStudent, setStudentId } = useStudentSelection(students)
  const [status, setStatus] = useState<'all' | 'upcoming' | 'past'>('all')
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)

  const queryArgs = useMemo(
    () => ({
      student_id: activeStudent,
      ...(status === 'all' ? {} : { status }),
    }),
    [activeStudent, status],
  )
  const sessionsQuery = useToolQuery<SessionListData>(
    'list_sessions',
    queryArgs,
    Boolean(activeStudent),
  )
  const sessions = sessionsQuery.data?.data.sessions ?? []
  const { config } = useIdentity()

  return (
    <div>
      <PageHeader
        title="Session Management"
        description="Browse authorized session records and submit reschedule requests for backend validation."
        action={config && <BadgeTime now={config.now} timezone={config.timezone} />}
      />
      {studentsQuery.isLoading ? (
        <LoadingState label="Loading authorized students" />
      ) : studentsQuery.error ? (
        <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
      ) : students.length === 0 ? (
        <Card><EmptyState title="No accessible students" description="No student records were returned for this caller." /></Card>
      ) : (
        <>
          <Card className="mb-4">
            <CardContent>
              <div className="grid grid-2 items-end">
                <StudentSelect students={students} value={activeStudent} onChange={setStudentId} />
                <div className="field">
                  <label className="field-label" htmlFor="session-status-filter">Session filter</label>
                  <Select id="session-status-filter" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
                    <option value="all">All returned sessions</option>
                    <option value="upcoming">Upcoming per backend time</option>
                    <option value="past">Past per backend time</option>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
          {sessionsQuery.isLoading ? (
            <LoadingState label="Loading sessions" />
          ) : sessionsQuery.error ? (
            <ErrorState message={sessionsQuery.error.message} onRetry={() => void sessionsQuery.refetch()} />
          ) : sessions.length === 0 ? (
            <Card><EmptyState title="No matching sessions" description="The backend returned no sessions for this student and filter." /></Card>
          ) : (
            <Card>
              <CardHeader>
                <div>
                  <h2 className="m-0 text-sm font-semibold">Session records</h2>
                  <p className="small subtle mt-1">Dates use the backend-provided assignment time reference.</p>
                </div>
                <span className="small subtle">{sessions.length} returned</span>
              </CardHeader>
              <CardContent className="table-wrap p-0">
                <table className="data-table">
                  <thead><tr><th>Session</th><th>Start</th><th>Mentor</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {sessions.map((session, index) => (
                      <tr key={`${session.session_id}-${session.start}-${index}`}>
                        <td><span className="inline-code">{session.session_id}</span></td>
                        <td>
                          <div>{formatDateTime(session.start, config?.timezone)}</div>
                          <div className="small subtle">{session.duration_min} minutes</div>
                        </td>
                        <td>{session.mentor_name}</td>
                        <td>{session.type.replaceAll('_', ' ')}</td>
                        <td><StatusBadge status={session.status} /></td>
                        <td>
                          <div className="row">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedSession(session)}>
                              <Eye size={13} /> Details
                            </Button>
                            {session.status === 'scheduled' && config && Date.parse(session.start) >= Date.parse(config.now) && (
                              <RescheduleButton session={session} />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </>
      )}
      <SessionDetailsDialog session={selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)} />
    </div>
  )
}

function BadgeTime({ now, timezone }: { now: string; timezone: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
      <div className="row text-[11px] font-semibold"><CalendarClock size={13} /> Fixed assignment time</div>
      <div className="small subtle mt-1">{formatDateTime(now, timezone)} · {timezone}</div>
    </div>
  )
}

function RescheduleButton({ session }: { session: Session }) {
  const { config } = useIdentity()
  const [open, setOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [proposed, setProposed] = useState('')
  const [failure, setFailure] = useState<Error | null>(null)
  const form = useForm<RescheduleForm>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { newDateTime: '' },
  })
  const client = useQueryClient()
  const mutation = useToolExecution()

  const onSubmit = form.handleSubmit((values) => {
    if (!config) return
    try {
      setProposed(dateTimeLocalToIso(values.newDateTime, config.now))
      setFailure(null)
      setConfirmOpen(true)
    } catch (error) {
      setFailure(error instanceof Error ? error : new Error('The timezone could not be determined.'))
    }
  })

  const confirm = async () => {
    try {
      await mutation.mutateAsync({
        tool: 'reschedule_session',
        args: { session_id: session.session_id, new_datetime: proposed },
      })
      await client.invalidateQueries({ queryKey: ['tool'] })
      toast.success('Reschedule accepted', { description: 'The backend updated the session record.' })
      setConfirmOpen(false)
      setOpen(false)
      form.reset()
    } catch (error) {
      setFailure(error instanceof Error ? error : new Error('The reschedule request failed.'))
      setConfirmOpen(false)
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <RefreshCw size={12} /> Reschedule
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Reschedule {session.session_id}</DialogTitle>
          <DialogDescription>
            Proposed times are interpreted in {config?.timezone ?? 'the configured timezone'} and validated by the backend.
          </DialogDescription>
          <div className="grid grid-2">
            <div className="rounded-lg border border-[var(--border)] p-3">
              <span className="small subtle">Current session</span>
              <div className="body-copy mt-1 font-semibold">{formatDateTime(session.start, config?.timezone)}</div>
            </div>
            <div className="rounded-lg border border-indigo-400/30 bg-indigo-500/5 p-3">
              <span className="small subtle">Proposed session</span>
              <div className="body-copy mt-1 font-semibold">
                {proposed ? formatDateTime(proposed, config?.timezone) : 'Choose below'}
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-3">
            <div className="row mb-2"><Clock3 size={13} /><strong className="small">Backend policy checks</strong></div>
            <ul className="small subtle m-0 pl-4">
              <li>At least 12 hours’ notice before the existing session</li>
              <li>No overlapping sessions; at most 3 changes per student per month</li>
              <li>Proposed time must be future, distinct, timezone-aware, and outside Dec 30–Jan 3</li>
            </ul>
          </div>
          <form onSubmit={(event) => void onSubmit(event)} className="stack" noValidate>
            <div className="field">
              <label className="field-label" htmlFor={`proposed-${session.session_id}`}>New date and time</label>
              <Input
                id={`proposed-${session.session_id}`}
                type="datetime-local"
                {...form.register('newDateTime')}
                aria-invalid={Boolean(form.formState.errors.newDateTime)}
              />
              {form.formState.errors.newDateTime && (
                <span className="field-hint text-rose-300">{form.formState.errors.newDateTime.message}</span>
              )}
            </div>
            {failure && (
              <div className="auth-prompt" role="alert">
                <strong className="small">{failure instanceof ApiError && failure.code ? `${failure.code}: ` : ''}{failure.message}</strong>
                <p className="small subtle mt-1">No successful UI update was applied. Correct the request or choose another time.</p>
              </div>
            )}
            <div className="row justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Review request</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm reschedule"
        description={`Submit the requested change for ${session.session_id}? The backend will enforce policy and only update local in-memory state; no notification is sent.`}
        confirmLabel="Submit reschedule"
        pending={mutation.isPending}
        onConfirm={() => void confirm()}
      />
    </>
  )
}

function SessionDetailsDialog({
  session,
  onOpenChange,
}: {
  session: Session | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(session)} onOpenChange={onOpenChange}>
      {session && (
        <DialogContent>
          <DialogTitle>Session details</DialogTitle>
          <DialogDescription>Fields returned by the authorized list_sessions call.</DialogDescription>
          <div className="grid grid-2">
            {[
              ['Session ID', session.session_id],
              ['Student ID', session.student_id],
              ['Type', session.type],
              ['Mentor', session.mentor_name],
              ['Start', session.start],
              ['Duration', `${session.duration_min} minutes`],
              ['Status', session.status],
              ['Family summary', session.summary ?? 'No family summary returned'],
            ].map(([label, value]) => (
              <div className="rounded-lg border border-[var(--border)] p-3" key={label}>
                <div className="small subtle">{label}</div>
                <div className="body-copy mt-1 break-words">{value}</div>
              </div>
            ))}
          </div>
          <div className="row justify-end"><Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button></div>
        </DialogContent>
      )}
    </Dialog>
  )
}
