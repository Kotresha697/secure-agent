import { useStudentSelection } from '@/hooks/use-student-selection'
import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Clock3,
  Users,
  Wrench,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { useActivity, useIdentity } from '@/context/hooks'
import { callTool } from '@/services/api'
import { useToolQuery, useToolRegistry } from '@/hooks/use-tool'
import { ApiError } from '@/types/api'
import { EMPTY_STUDENTS } from '@/lib/constants'
import { formatDateTime } from '@/lib/utils'
import type { StudentListData, Session, SessionListData, ProgressData } from '@/types/data'
import { PageHeader, ErrorState, LoadingState, EmptyState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StudentSelect } from '@/components/student-select'

const ACTIONS = new Set(['reschedule_session', 'escalate_to_coach', 'log_feedback'])

export function OverviewPage() {
  const { caller, config } = useIdentity()
  const { activity, recordActivity } = useActivity()
  const registryQuery = useToolRegistry()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const { activeStudent, setStudentId } = useStudentSelection(students)

  const sessionQueries = useQueries({
    queries: students.map((student) => ({
      queryKey: ['tool', caller?.caller_id, caller?.role, 'list_sessions', { student_id: student.student_id }],
      enabled: Boolean(caller),
      queryFn: async () => {
        if (!caller) throw new Error('Select a demo caller before using tools.')
        const args = { student_id: student.student_id }
        try {
          const result = await callTool<SessionListData>('list_sessions', caller.caller_id, caller.role, args)
          recordActivity({
            tool: 'list_sessions',
            caller,
            args,
            success: true,
            httpStatus: result.httpStatus,
            durationMs: result.durationMs,
            data: result.data,
          })
          return result
        } catch (error) {
          recordActivity({
            tool: 'list_sessions',
            caller,
            args,
            success: false,
            httpStatus: error instanceof Error && 'status' in error ? Number(error.status) : null,
            durationMs: error instanceof Error && 'durationMs' in error ? Number(error.durationMs) : null,
            error: {
              code: error instanceof Error && 'code' in error ? String(error.code) : undefined,
              message: error instanceof Error ? error.message : 'The request failed.',
            },
          })
          throw error
        }
      },
      retry: (count: number, error: unknown) =>
        count < 1 &&
        error instanceof ApiError &&
        (error.kind === 'network' || (error.kind === 'http' && (error.status ?? 0) >= 500)),
    })),
  })

  const progressQuery = useToolQuery<ProgressData>(
    'get_progress',
    { student_id: activeStudent },
    Boolean(activeStudent),
  )

  const sessions = useMemo(
    () => sessionQueries.flatMap((query) => query.data?.data.sessions ?? []),
    [sessionQueries],
  )
  const nowMs = config ? Date.parse(config.now) : Number.NaN
  const upcoming = sessions
    .filter((session) => session.status === 'scheduled' && Date.parse(session.start) >= nowMs)
    .sort((left, right) => Date.parse(left.start) - Date.parse(right.start))
  const past = sessions.filter((session) => Date.parse(session.start) < nowMs)
  const observedActions = activity.filter((item) => item.success && ACTIONS.has(item.tool))
  const chartData = [
    { label: 'Upcoming', total: upcoming.length },
    { label: 'Past', total: past.length },
  ]
  const progressEntries = progressQuery.data?.data.entries ?? []
  const progressByDate = Object.values(
    progressEntries.reduce<Record<string, { date: string; entries: number }>>((result, entry) => {
      result[entry.date] ??= { date: entry.date, entries: 0 }
      result[entry.date].entries += 1
      return result
    }, {}),
  ).sort((left, right) => left.date.localeCompare(right.date))

  if (studentsQuery.isLoading || registryQuery.isLoading) return <LoadingState label="Loading authorized overview" />
  if (studentsQuery.error) {
    return <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
  }
  if (registryQuery.error) {
    return <ErrorState message={registryQuery.error.message} onRetry={() => void registryQuery.refetch()} />
  }

  const timeline = upcoming.slice(0, 5)
  const sessionLoading = sessionQueries.some((query) => query.isLoading)
  const sessionError = sessionQueries.find((query) => query.error)?.error

  return (
    <div>
      <PageHeader
        title="Overview"
        description="A live view of data returned for the selected demo caller. All access checks remain on the backend."
        action={<Badge tone="accent">Updated from API</Badge>}
      />

      <div className="grid grid-4 mb-4">
        <StatCard label="Accessible students" value={students.length} icon={<Users size={16} />} hint="Current caller scope" />
        <StatCard label="Upcoming sessions" value={upcoming.length} icon={<CalendarDays size={16} />} hint="From authorized session records" />
        <StatCard label="Registered tools" value={registryQuery.data?.length ?? 0} icon={<Wrench size={16} />} hint="Loaded from GET /tools" />
        <StatCard label="Tool calls observed" value={activity.length} icon={<Activity size={16} />} hint="This frontend session only" />
      </div>

      <div className="grid grid-2 mb-4">
        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Session activity</h2>
              <p className="small subtle mt-1">Actual session records, grouped by the backend’s fixed meta.now.</p>
            </div>
          </CardHeader>
          <CardContent>
            {sessionLoading ? (
              <div className="chart-wrap grid place-items-center text-xs subtle">Loading sessions…</div>
            ) : sessionError ? (
              <p className="small text-rose-300">{sessionError instanceof Error ? sessionError.message : 'Session request failed.'}</p>
            ) : sessions.length === 0 ? (
              <EmptyState title="No session records" description="No sessions were returned for this caller." />
            ) : (
              <div className="chart-wrap" aria-label="Bar chart of upcoming and past session counts">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--surface-raised)', borderColor: 'var(--border)', borderRadius: 9, fontSize: 11 }} />
                    <Bar dataKey="total" fill="#818cf8" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Upcoming timeline</h2>
              <p className="small subtle mt-1">The next sessions visible to the selected caller.</p>
            </div>
            <Link to="/sessions" aria-label="Open session management"><ArrowUpRight size={15} /></Link>
          </CardHeader>
          <CardContent>
            {sessionLoading ? (
              <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>
            ) : sessionError ? (
              <p className="small text-rose-300">{sessionError instanceof Error ? sessionError.message : 'Session request failed.'}</p>
            ) : timeline.length === 0 ? (
              <EmptyState title="Nothing scheduled" description="No upcoming scheduled sessions were returned." />
            ) : (
              <div className="timeline">
                {timeline.map((session) => <SessionTimelineItem key={`${session.session_id}-${session.start}`} session={session} timeZone={config?.timezone} />)}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-2">
        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Progress activity</h2>
              <p className="small subtle mt-1">Recorded entries for one accessible student; no scores or completion percentages inferred.</p>
            </div>
          </CardHeader>
          <CardContent>
            {students.length > 0 && (
              <div className="mb-4 max-w-sm">
                <StudentSelect students={students} value={activeStudent} onChange={setStudentId} />
              </div>
            )}
            {progressQuery.isLoading ? (
              <div className="chart-wrap grid place-items-center text-xs subtle">Loading recorded progress…</div>
            ) : progressQuery.error ? (
              <p className="small text-rose-300">{progressQuery.error.message}</p>
            ) : progressByDate.length === 0 ? (
              <EmptyState title="No progress entries" description="The API returned no recorded progress for this student." />
            ) : (
              <div className="chart-wrap" aria-label="Recorded progress entries by date">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={progressByDate} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--surface-raised)', borderColor: 'var(--border)', borderRadius: 9, fontSize: 11 }} />
                    <Bar dataKey="entries" name="Recorded entries" fill="#22d3ee" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Recent successful actions</h2>
              <p className="small subtle mt-1">Observed by this frontend only; not a backend audit feed.</p>
            </div>
            <Link to="/history"><ArrowUpRight size={15} /></Link>
          </CardHeader>
          <CardContent>
            {observedActions.length === 0 ? (
              <EmptyState title="No actions observed yet" description="Confirmed actions completed through this browser session will appear here." icon={<CircleCheck size={18} />} />
            ) : (
              <div className="stack">
                {observedActions.slice(0, 5).map((entry) => (
                  <div className="row-between border-b border-[var(--border)] pb-3 last:border-0 last:pb-0" key={entry.id}>
                    <div className="row">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300"><CircleCheck size={15} /></span>
                      <div>
                        <div className="body-copy font-semibold">{entry.tool.replaceAll('_', ' ')}</div>
                        <div className="small subtle">{entry.caller.role} · client-observed</div>
                      </div>
                    </div>
                    <span className="small subtle">{entry.durationMs ?? '—'} ms</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="small subtle mt-4">
        Time reference: {config?.now ? formatDateTime(config.now, config.timezone) : 'unavailable'} ·
        {` ${activity.filter((item) => item.success).length} successful calls observed · `}
        {activity.filter((item) => !item.success).length} rejected/failed calls observed
      </p>
    </div>
  )
}

function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string
  value: number
  hint: string
  icon: React.ReactNode
}) {
  return (
    <Card className="stat-card">
      <div className="row-between">
        <span className="stat-label">{label}</span>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300">{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="small subtle">{hint}</span>
    </Card>
  )
}

function SessionTimelineItem({ session, timeZone }: { session: Session; timeZone?: string }) {
  return (
    <div className="timeline-item">
      <span className="timeline-dot" />
      <div>
        <div className="row-between">
          <strong className="body-copy">{session.type.replaceAll('_', ' ')}</strong>
          <span className="small subtle">{formatDateTime(session.start, timeZone)}</span>
        </div>
        <div className="row mt-1 text-[11px] text-[var(--muted)]">
          <Clock3 size={12} /> {session.student_id} · {session.duration_min} min · {session.mentor_name}
        </div>
      </div>
    </div>
  )
}
