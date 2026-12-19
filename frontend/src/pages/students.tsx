import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserRound, ArrowUpRight } from 'lucide-react'
import { useToolQuery } from '@/hooks/use-tool'
import { EMPTY_STUDENTS } from '@/lib/constants'
import type { StudentListData } from '@/types/data'
import { PageHeader, EmptyState, ErrorState, LoadingState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function StudentsPage() {
  const [search, setSearch] = useState('')
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? EMPTY_STUDENTS
  const filtered = useMemo(
    () => students.filter((student) =>
      `${student.name} ${student.student_id} ${student.coach_id}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [search, students],
  )

  return (
    <div>
      <PageHeader
        title="Student Directory"
        description="Only profiles returned by list_students for the current backend-authorized caller are shown."
        action={<Badge tone="accent">{students.length} accessible</Badge>}
      />
      {studentsQuery.isLoading ? (
        <LoadingState label="Loading authorized students" />
      ) : studentsQuery.error ? (
        <ErrorState message={studentsQuery.error.message} onRetry={() => void studentsQuery.refetch()} />
      ) : (
        <Card>
          <CardHeader>
            <div className="w-full">
              <div className="row-between wrap">
                <div>
                  <h2 className="m-0 text-sm font-semibold">Accessible profiles</h2>
                  <p className="small subtle mt-1">Internal contact details and unreturned dataset fields are never requested.</p>
                </div>
                <div className="relative w-full max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={14} aria-hidden="true" />
                  <Input
                    className="pl-9"
                    aria-label="Search accessible students"
                    placeholder="Search name or ID"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          {filtered.length === 0 ? (
            <EmptyState
              title={students.length === 0 ? 'No accessible students' : 'No matches'}
              description={students.length === 0 ? 'The backend returned an empty authorized scope.' : 'Try a different name or student ID.'}
            />
          ) : (
            <CardContent className="table-wrap p-0">
              <table className="data-table">
                <thead>
                  <tr><th>Student</th><th>Grade</th><th>Assigned coach</th><th>Status</th><th>Explore</th></tr>
                </thead>
                <tbody>
                  {filtered.map((student) => (
                    <tr key={student.student_id}>
                      <td>
                        <div className="row">
                          <div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-300">
                            <UserRound size={15} />
                          </div>
                          <div>
                            <div className="body-copy font-semibold">{student.name}</div>
                            <div className="small subtle">{student.student_id}</div>
                          </div>
                        </div>
                      </td>
                      <td>Grade {student.grade}</td>
                      <td><span className="inline-code">{student.coach_id}</span></td>
                      <td><Badge tone={student.status === 'active' ? 'success' : 'neutral'}>{student.status}</Badge></td>
                      <td>
                        <div className="row">
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/roadmaps?student=${encodeURIComponent(student.student_id)}`}>
                              Roadmap <ArrowUpRight size={12} />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/sessions?student=${encodeURIComponent(student.student_id)}`}>
                              Sessions <ArrowUpRight size={12} />
                            </Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  )
}
