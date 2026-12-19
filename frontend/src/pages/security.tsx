import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useToolExecution, useToolQuery } from '@/hooks/use-tool'
import { useActivity, useIdentity } from '@/context/hooks'
import type { StudentListData } from '@/types/data'
import { PageHeader, EmptyState } from '@/components/common'
import { StudentSelect } from '@/components/student-select'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { JsonView } from '@/components/json-view'
import { ApiError } from '@/types/api'

const probeSchema = z.object({
  studentId: z.string().min(1, 'Enter a student ID to test.'),
})

type ProbeValues = z.infer<typeof probeSchema>

const rolePolicies = [
  { role: 'teen', scope: 'Own student record only', faq: 'Public FAQs', condition: 'caller_id must match student_id' },
  { role: 'parent', scope: 'Linked child records', faq: 'Public FAQs', condition: 'Parent and student links must agree' },
  { role: 'coach', scope: 'Assigned student records', faq: 'Public + internal FAQs', condition: 'Assignment list and student coach must agree' },
]

export function SecurityPage() {
  const { caller } = useIdentity()
  const { activity } = useActivity()
  const studentsQuery = useToolQuery<StudentListData>('list_students', {})
  const students = studentsQuery.data?.data.students ?? []
  const execution = useToolExecution()
  const [probeResult, setProbeResult] = useState<unknown>(null)
  const [probeError, setProbeError] = useState<Error | null>(null)
  const form = useForm<ProbeValues>({
    resolver: zodResolver(probeSchema),
    defaultValues: { studentId: '' },
  })

  const probeStudent = useWatch({ control: form.control, name: 'studentId' })
  const [probeTool, setProbeTool] = useState('get_roadmap')
  const submitProbe = form.handleSubmit(async (values) => {
    setProbeResult(null)
    setProbeError(null)
    try {
      const response = await execution.mutateAsync({
        tool: probeTool,
        args: { student_id: values.studentId.trim() },
      })
      setProbeResult({ ok: true, data: response.data })
    } catch (error) {
      setProbeError(error instanceof Error ? error : new Error('Authorization probe failed.'))
      setProbeResult(
        error instanceof ApiError
          ? error.payload ?? { ok: false, error: { code: error.code, message: error.message } }
          : null,
      )
    }
  })

  const denied = activity.filter((entry) => !entry.success && entry.error?.code === 'forbidden')

  return (
    <div>
      <PageHeader
        title="Security & Permissions"
        description="Demonstrate the backend’s current authorization and privacy behavior without treating this UI as a security boundary."
        action={<Badge tone="warning">No authentication implemented</Badge>}
      />
      <div className="grid grid-2 mb-4">
        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Current demo caller</h2>
              <p className="small subtle mt-1">Identity values are development-only and are not credentials.</p>
            </div>
            <Badge tone="accent">{caller?.role ?? 'unknown role'}</Badge>
          </CardHeader>
          <CardContent>
            <div className="row-between border-b border-[var(--border)] pb-3">
              <span className="small subtle">Selected demo identity</span>
              <strong className="body-copy">{caller?.display_name ?? 'Unavailable'} · {caller?.caller_id ?? '—'}</strong>
            </div>
            <div className="row-between py-3">
              <span className="small subtle">Accessible students returned</span>
              <strong className="body-copy">{studentsQuery.isLoading ? 'Loading…' : students.length}</strong>
            </div>
            {studentsQuery.error && <p className="small text-rose-300">{studentsQuery.error.message}</p>}
            <p className="small subtle">
              The client never computes permission grants. It displays the result of list_students and lets each endpoint make its own authorization decision.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Authorization policy</h2>
              <p className="small subtle mt-1">Summarized from the current backend authorization code.</p>
            </div>
            <Badge tone="success"><span className="status-dot" /> Backend enforced</Badge>
          </CardHeader>
          <CardContent className="stack">
            {rolePolicies.map((policy) => (
              <div className={`rounded-lg border p-3 ${caller?.role === policy.role ? 'border-indigo-400/40 bg-indigo-500/5' : 'border-[var(--border)]'}`} key={policy.role}>
                <div className="row-between">
                  <strong className="body-copy capitalize">{policy.role}</strong>
                  {caller?.role === policy.role && <Badge tone="accent">Selected</Badge>}
                </div>
                <div className="small mt-2 text-[var(--text)]">{policy.scope}</div>
                <div className="small subtle mt-1">{policy.condition}</div>
                <div className="small subtle mt-1">FAQ audience: {policy.faq}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-2 mb-4">
        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Try an authorization check</h2>
              <p className="small subtle mt-1">Submit a read-only tool with any student ID; the backend returns the actual outcome.</p>
            </div>
          </CardHeader>
          <CardContent>
            <form className="stack" onSubmit={(event) => void submitProbe(event)} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="authorization-tool">Probe tool</label>
                <Select id="authorization-tool" value={probeTool} disabled={execution.isPending} onChange={(event) => { setProbeTool(event.target.value); setProbeResult(null) }}>
                  <option value="get_progress">get_progress</option>
                  <option value="list_sessions">list_sessions</option>
                  <option value="get_roadmap">get_roadmap</option>
                </Select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="probe-student">Student ID</label>
                <Input
                  id="probe-student"
                  disabled={execution.isPending}
                  placeholder="Type an ID; inaccessible records are not listed"
                  {...form.register('studentId', { onChange: () => setProbeResult(null) })}
                  aria-invalid={Boolean(form.formState.errors.studentId)}
                />
                {form.formState.errors.studentId && <span className="field-hint text-rose-300">{form.formState.errors.studentId.message}</span>}
              </div>
              {students.length > 0 && (
                <div className="row-between wrap">
                  <span className="small subtle">Or use an accessible student</span>
                  <StudentSelect
                    students={students}
                    value={students.some((student) => student.student_id === probeStudent) ? probeStudent : ''}
                    label="Quick selection"
                    disabled={execution.isPending}
                    onChange={(value) => { setProbeResult(null); form.setValue('studentId', value, { shouldValidate: true }) }}
                  />
                </div>
              )}
              <div className="row-between">
                <p className="small subtle">Caller: {caller?.role} · {caller?.caller_id}</p>
                <Button type="submit" disabled={execution.isPending || !caller}>
                  {execution.isPending ? 'Checking…' : 'Submit authorization probe'}
                </Button>
              </div>
            </form>
            {probeResult !== null && (
              <div className="mt-4">
                <div className="row mb-2">
                  <Badge tone={probeError ? 'danger' : 'success'}>
                    {probeError instanceof ApiError ? `${probeError.code ?? probeError.kind}` : probeError ? 'request failed' : 'authorized'}
                  </Badge>
                  <span className="small subtle">Observed API response</span>
                </div>
                <JsonView value={probeResult} />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Privacy boundaries</h2>
              <p className="small subtle mt-1">What this frontend does—and does not—claim.</p>
            </div>
            <Badge tone="accent">Backend remains authoritative</Badge>
          </CardHeader>
          <CardContent className="stack">
            {[
              ['Scoped reads', 'The UI requests records using the selected demo identity; endpoint authorization is still enforced server-side.'],
              ['Selected fields', 'The API returns selected student, session, roadmap, and progress fields. This UI does not fetch private FAQs directly.'],
              ['Action safety', 'Reschedule, escalation, feedback, and reset require confirmation. Backend policy checks determine whether a mutation succeeds.'],
              ['No external services', 'No LLM, external API, API key, or notification service is integrated.'],
              ['No unsupported claims', 'This local demo does not implement real authentication, encryption guarantees, or production access controls.'],
            ].map(([title, detail]) => (
              <div className="row items-start" key={title}>
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-300" />
                <div><strong className="body-copy">{title}</strong><p className="small subtle mt-1">{detail}</p></div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <h2 className="m-0 text-sm font-semibold">Denied requests observed in this browser</h2>
            <p className="small subtle mt-1">Session-only frontend observations; not a complete or secure backend audit log.</p>
          </div>
          <Badge tone="warning">{denied.length} observed</Badge>
        </CardHeader>
        {denied.length === 0 ? (
          <EmptyState title="No denied calls observed" description="Unauthorized probe responses with a forbidden error will appear here during this frontend session." />
        ) : (
          <CardContent className="table-wrap p-0">
            <table className="data-table">
              <thead><tr><th>Tool</th><th>Caller</th><th>Error</th><th>Client-observed</th><th>Details</th></tr></thead>
              <tbody>
                {denied.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.tool}</td>
                    <td>{entry.caller.role} · {entry.caller.caller_id}</td>
                    <td><Badge tone="danger">{entry.error?.code}</Badge></td>
                    <td>{new Date(entry.observedAt).toLocaleString()}</td>
                    <td>{entry.error?.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
