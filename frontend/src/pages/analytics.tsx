import { useStudentSelection } from '@/hooks/use-student-selection'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarRange, ChartNoAxesColumn, Flag } from 'lucide-react'
import { useIdentity } from '@/context/hooks'
import { useToolQuery } from '@/hooks/use-tool'
import type { ProgressData, Roadmap, StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StudentSelect } from '@/components/student-select'
import { StatusBadge } from '@/components/status-badge'
import { formatDate } from '@/lib/utils'
import { EMPTY_STUDENTS } from '@/lib/constants'

export function AnalyticsPage() {
  const { config } = useIdentity()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const { activeStudent, setStudentId } = useStudentSelection(students)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const progressArgs = useMemo(
    () => ({
      student_id: activeStudent,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [activeStudent, from, to],
  )
  const progressQuery = useToolQuery<ProgressData>(
    'get_progress',
    progressArgs,
    Boolean(activeStudent),
  )
  const roadmapQuery = useToolQuery<Roadmap>(
    'get_roadmap',
    { student_id: activeStudent },
    Boolean(activeStudent),
  )
  const entries = progressQuery.data?.data.entries ?? []
  const milestones = roadmapQuery.data?.data.goals.flatMap((goal) => goal.milestones) ?? []
  const statusCounts = milestones.reduce<Record<string, number>>((result, milestone) => {
    result[milestone.status] = (result[milestone.status] ?? 0) + 1
    return result
  }, {})
  const timeline = Object.values(
    entries.reduce<Record<string, { date: string; records: number }>>((result, entry) => {
      result[entry.date] ??= { date: entry.date, records: 0 }
      result[entry.date].records += 1
      return result
    }, {}),
  ).sort((left, right) => left.date.localeCompare(right.date))

  return (
    <div>
      <PageHeader
        title="Progress Analytics"
        description="Visualizations summarize only recorded, authorized progress entries and roadmap milestones."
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
              <div className="grid grid-3 items-end">
                <StudentSelect students={students} value={activeStudent} onChange={setStudentId} />
                <div className="field">
                  <label className="field-label" htmlFor="progress-from">From (inclusive)</label>
                  <Input id="progress-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="progress-to">To (inclusive)</label>
                  <Input id="progress-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
                </div>
              </div>
              <p className="field-hint mt-3">
                Bounds use YYYY-MM-DD and are inclusive. Current dataset reference: {config?.now ?? 'unavailable'}.
              </p>
            </CardContent>
          </Card>

          {progressQuery.isLoading ? (
            <LoadingState label="Loading recorded progress" />
          ) : progressQuery.error ? (
            <ErrorState message={progressQuery.error.message} onRetry={() => void progressQuery.refetch()} />
          ) : (
            <div className="grid grid-2 mb-4">
              <Card>
                <CardHeader>
                  <div className="row">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300"><ChartNoAxesColumn size={15} /></span>
                    <div>
                      <h2 className="m-0 text-sm font-semibold">Recorded progress timeline</h2>
                      <p className="small subtle mt-1">{entries.length} actual entries in the selected range</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {timeline.length === 0 ? (
                    <EmptyState title="No progress data" description="The API returned no entries in this range." />
                  ) : (
                    <div className="chart-wrap" aria-label="Recorded progress entries by date">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={timeline} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 9 }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ background: 'var(--surface-raised)', borderColor: 'var(--border)', borderRadius: 9, fontSize: 11 }} />
                          <Bar dataKey="records" name="Recorded entries" fill="#22d3ee" radius={[5, 5, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="row">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300"><Flag size={15} /></span>
                    <div>
                      <h2 className="m-0 text-sm font-semibold">Roadmap milestone summary</h2>
                      <p className="small subtle mt-1">Status counts from the returned roadmap only</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {roadmapQuery.isLoading ? (
                    <p className="small subtle">Loading milestone records…</p>
                  ) : roadmapQuery.error ? (
                    <p className="small text-rose-300">{roadmapQuery.error.message}</p>
                  ) : milestones.length === 0 ? (
                    <EmptyState title="No milestones returned" description="No milestone summary can be computed without records." />
                  ) : (
                    <div className="stack">
                      {Object.entries(statusCounts).map(([statusValue, count]) => (
                        <div className="row-between" key={statusValue}>
                          <StatusBadge status={statusValue} />
                          <span className="body-copy font-semibold">{count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <div>
                <h2 className="m-0 text-sm font-semibold">Progress records</h2>
                <p className="small subtle mt-1">Entries are displayed verbatim from the authorized API response.</p>
              </div>
              <CalendarRange size={15} className="text-[var(--muted)]" />
            </CardHeader>
            {progressQuery.isLoading ? (
              <CardContent><div className="stack"><div className="skeleton" /><div className="skeleton" /></div></CardContent>
            ) : progressQuery.error ? (
              <CardContent role="alert">{progressQuery.error.message}</CardContent>
            ) : entries.length === 0 ? (
              <EmptyState title="No records" description="No progress entries are available for this range." />
            ) : (
              <CardContent className="table-wrap p-0">
                <table className="data-table">
                  <thead><tr><th>Date</th><th>Entry ID</th><th>Recorded progress</th></tr></thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.log_id}>
                        <td>{formatDate(entry.date, config?.timezone)}</td>
                        <td><span className="inline-code">{entry.log_id}</span></td>
                        <td className="min-w-[220px]">{entry.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
