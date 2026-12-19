import { useStudentSelection } from '@/hooks/use-student-selection'
import { BookOpen, CalendarClock, Target } from 'lucide-react'
import { useIdentity } from '@/context/hooks'
import { useToolQuery } from '@/hooks/use-tool'
import { formatDate } from '@/lib/utils'
import { EMPTY_STUDENTS } from '@/lib/constants'
import type { Roadmap, StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StudentSelect } from '@/components/student-select'
import { StatusBadge } from '@/components/status-badge'

export function RoadmapsPage() {
  const { config } = useIdentity()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const { activeStudent, setStudentId } = useStudentSelection(students)

  const roadmapQuery = useToolQuery<Roadmap>(
    'get_roadmap',
    { student_id: activeStudent },
    Boolean(activeStudent),
  )
  const roadmap = roadmapQuery.data?.data

  return (
    <div>
      <PageHeader
        title="Learning Roadmaps"
        description="Recorded goals and milestone states returned by get_roadmap for an accessible student."
      />
      {studentsQuery.isLoading ? (
        <LoadingState label="Loading authorized students" />
      ) : studentsQuery.error ? (
        <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
      ) : students.length === 0 ? (
        <Card><EmptyState title="No accessible students" description="The backend returned no student profiles for this caller." /></Card>
      ) : (
        <>
          <Card className="mb-4">
            <CardContent>
              <StudentSelect
                students={students}
                value={activeStudent}
                onChange={(value) => setStudentId(value)}
              />
            </CardContent>
          </Card>
          {roadmapQuery.isLoading ? (
            <LoadingState label="Loading roadmap" />
          ) : roadmapQuery.error ? (
            <ErrorState message={roadmapQuery.error.message} onRetry={() => void roadmapQuery.refetch()} />
          ) : !roadmap ? (
            <Card><EmptyState title="Roadmap unavailable" description="No roadmap response is available for this student." /></Card>
          ) : (
            <div className="stack">
              <div className="row-between">
                <div>
                  <h2 className="m-0 text-lg font-semibold">Goals & milestones</h2>
                  <p className="small subtle mt-1">Last updated {formatDate(roadmap.updated_at, config?.timezone)}</p>
                </div>
                <Badge tone="accent">{roadmap.goals.length} recorded goals</Badge>
              </div>
              {roadmap.goals.length === 0 ? (
                <Card><EmptyState title="No goals recorded" description="The roadmap contains no goal entries." /></Card>
              ) : (
                <div className="grid grid-2">
                  {roadmap.goals.map((goal) => (
                    <Card key={goal.goal_id}>
                      <CardHeader>
                        <div className="row">
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300"><Target size={15} /></span>
                          <div>
                            <h3 className="m-0 text-sm font-semibold">{goal.title}</h3>
                            <p className="small subtle mt-1">{goal.goal_id}</p>
                          </div>
                        </div>
                        <Badge>{goal.milestones.length} milestones</Badge>
                      </CardHeader>
                      <CardContent>
                        {goal.milestones.length === 0 ? (
                          <EmptyState title="No milestones" description="No milestone data was returned for this goal." />
                        ) : (
                          <div className="timeline">
                            {goal.milestones.map((milestone) => (
                              <div className="timeline-item" key={milestone.milestone_id}>
                                <span className="timeline-dot" />
                                <div>
                                  <div className="row-between wrap">
                                    <strong className="body-copy">{milestone.title}</strong>
                                    <StatusBadge status={milestone.status} />
                                  </div>
                                  <div className="row mt-2 text-[11px] text-[var(--muted)]">
                                    <CalendarClock size={12} />
                                    Due {formatDate(milestone.due_date, config?.timezone)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
      <p className="small subtle mt-4">
        <BookOpen size={12} className="mr-1 inline-block" />
        Missing roadmaps and backend authorization errors are shown as returned; no roadmap is inferred.
      </p>
    </div>
  )
}
