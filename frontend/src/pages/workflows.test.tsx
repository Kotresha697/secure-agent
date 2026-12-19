import { callerKey } from '@/context/contexts'
import { useIdentity } from '@/context/hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/app-shell'
import { PlaygroundPage } from '@/pages/playground'
import { SessionsPage } from '@/pages/sessions'
import { KnowledgePage } from '@/pages/knowledge'
import { jsonResponse, renderWithProviders } from '@/test/test-utils'
import { useToolExecution } from '@/hooks/use-tool'

const config = {
  now: '2026-12-21T10:00:00+05:30',
  timezone: 'Asia/Kolkata',
  callers: [
    { caller_id: 'ST001', role: 'teen', display_name: 'Demo Teen' },
    { caller_id: 'P001', role: 'parent', display_name: 'Demo Parent' },
  ],
  reset_enabled: false,
}

const feedbackTool = {
  name: 'log_feedback',
  description: 'Action: record non-empty feedback for an authorized student.',
  parameters: {
    type: 'object',
    required: ['student_id', 'text'],
    properties: {
      student_id: { type: 'string', description: 'Authorized student ID.' },
      text: { type: 'string', description: 'Feedback text.' },
    },
    additionalProperties: false,
  },
}

const students = {
  students: [
    { student_id: 'ST001', name: 'Demo Teen', grade: 8, coach_id: 'C01', status: 'active' },
  ],
}

const sessions = {
  sessions: [
    {
      session_id: 'S001',
      student_id: 'ST001',
      type: 'mentor_1on1',
      mentor_name: 'Demo Mentor',
      start: '2026-12-29T16:30:00+05:30',
      duration_min: 45,
      status: 'scheduled',
      summary: null,
    },
  ],
}

function setApiMock(actionHandler?: (body: Record<string, unknown>) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/demo-config')) return jsonResponse(config)
    if (url.endsWith('/tools')) return jsonResponse({ tools: [feedbackTool] })
    if (url.endsWith('/tools/list_students')) return jsonResponse({ ok: true, data: students })
    if (url.endsWith('/tools/list_sessions')) return jsonResponse({ ok: true, data: sessions })
    if (url.endsWith('/tools/log_feedback')) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      return actionHandler
        ? actionHandler(body)
        : jsonResponse({ ok: false, error: { code: 'forbidden', message: 'Caller is not authorized.' } })
    }
    if (url.endsWith('/tools/reschedule_session')) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      return actionHandler
        ? actionHandler(body)
        : jsonResponse({ ok: false, error: { code: 'invalid_request', message: 'Reschedule rejected.' } })
    }
    return jsonResponse({ detail: `Unexpected test request: ${url}` }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function IdentityHarness() {
  const { config: currentConfig, caller, selectCaller } = useIdentity()
  return (
    <div>
      <label htmlFor="identity-test">Identity</label>
      <select id="identity-test" value={caller ? callerKey(caller) : ''} onChange={(event) => selectCaller(event.target.value)}>
        {currentConfig?.callers.map((item) => <option key={callerKey(item)} value={callerKey(item)}>{item.display_name}</option>)}
      </select>
      <p>{caller?.caller_id} · {caller?.role}</p>
    </div>
  )
}

function ReadRetryHarness() {
  const execution = useToolExecution()
  const { caller } = useIdentity()
  return (
    <div>
      <p>{caller?.caller_id}</p>
      <button onClick={() => execution.mutate({ tool: 'list_students', args: {} })}>Run read</button>
      {execution.isSuccess && <p>Read completed</p>}
      {execution.isError && <p>Read failed: {execution.error.message}</p>}
    </div>
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('interactive workflows', () => {
  it('recovers from a disabled demo API and replaces a stale caller with a valid identity', async () => {
    window.sessionStorage.setItem('secureagent-demo-caller', 'coach:missing')
    const fetchMock = setApiMock()
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Not found.' }, 404))
    renderWithProviders(
      <MemoryRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<SessionsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('/api/demo-config (HTTP 404)')
    expect(screen.queryByText('No accessible students')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await screen.findByText('S001', {}, { timeout: 5000 })
    expect(screen.getByLabelText('Select demo caller identity')).toHaveValue('teen:ST001')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears FAQ responses when switching callers', async () => {
    const fetchMock = setApiMock()
    renderWithProviders(
      <MemoryRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<KnowledgePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    const suggestion = await screen.findByRole('button', { name: 'How do I reschedule a session?' })
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, data: { results: [
      { faq_id: 'F1', question: 'Rescheduling', answer: 'First caller response', updated_at: '2026-01-01' },
    ] } }))
    fireEvent.click(suggestion)
    await screen.findByText('First caller response')
    fireEvent.change(screen.getByLabelText('Select demo caller identity'), { target: { value: 'parent:P001' } })
    expect(screen.queryByText('First caller response')).toBeNull()
    expect(screen.getByLabelText('Search FAQ policies')).toHaveValue('')
  })

  it('switches the active caller role from development-provided identities', async () => {
    setApiMock()
    const user = userEvent.setup()
    renderWithProviders(<IdentityHarness />)

    await screen.findByText('ST001 · teen')
    await user.selectOptions(screen.getByLabelText('Identity'), 'parent:P001')

    expect(await screen.findByText('P001 · parent')).toBeInTheDocument()
  })

  it('retries one transient server error for a read-only tool', async () => {
    let readAttempts = 0
    const fetchMock = setApiMock()
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/demo-config')) return jsonResponse(config)
      if (url.endsWith('/tools/list_students')) {
        readAttempts += 1
        if (readAttempts === 1) return jsonResponse({ detail: 'Temporary API failure.' }, 503)
        return jsonResponse({ ok: true, data: students })
      }
      return jsonResponse({ detail: `Unexpected test request: ${url}` }, 404)
    })
    const user = userEvent.setup()
    renderWithProviders(<ReadRetryHarness />)

    await screen.findByText('ST001')
    await user.click(await screen.findByRole('button', { name: 'Run read' }))

    expect(await screen.findByText('Read completed', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(readAttempts).toBe(2)
  })

  it('requires explicit confirmation and shows a rejected mutation response', async () => {
    const fetchMock = setApiMock()
    const user = userEvent.setup()
    renderWithProviders(
      <MemoryRouter initialEntries={['/playground']}>
        <Routes><Route path="/playground" element={<PlaygroundPage />} /></Routes>
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'log_feedback' })
    await user.selectOptions(await screen.findByLabelText(/student id/i), 'ST001')
    await user.type(screen.getByLabelText(/^text/i), 'Please keep the workshop pace steady.')
    await user.click(screen.getByRole('button', { name: 'Run tool' }))

    expect(await screen.findByRole('heading', { name: 'Confirm log feedback?' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/tools/log_feedback'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Run action' }))

    expect(await screen.findByText(/rejected · forbidden/)).toBeInTheDocument()
    expect(await screen.findByText(/Caller is not authorized/)).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/tools/log_feedback'))).toHaveLength(1)
  })

  it('does not send a reschedule until confirmation and displays backend rejection verbatim', async () => {
    const fetchMock = setApiMock(() =>
      jsonResponse({
        ok: false,
        error: { code: 'invalid_request', message: 'The requested time conflicts with another session.' },
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <MemoryRouter initialEntries={['/sessions']}>
        <Routes><Route path="/sessions" element={<SessionsPage />} /></Routes>
      </MemoryRouter>,
    )

    await screen.findByText('S001')
    await user.click(screen.getByRole('button', { name: /reschedule/i }))
    fireEvent.change(screen.getByLabelText('New date and time'), {
      target: { value: '2026-12-28T17:30' },
    })
    expect(screen.getByLabelText('New date and time')).toHaveValue('2026-12-28T17:30')
    await user.click(screen.getByRole('button', { name: 'Review request' }))

    expect(await screen.findByRole('heading', { name: 'Confirm reschedule' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/tools/reschedule_session'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Submit reschedule' }))

    expect(await screen.findByText(/The requested time conflicts with another session/)).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/tools/reschedule_session'))).toHaveLength(1)
  })

  it('refreshes session records after a backend-accepted reschedule', async () => {
    let updatedStart = sessions.sessions[0].start
    const fetchMock = setApiMock((body) => {
      const request = body as { args: { new_datetime: string } }
      updatedStart = request.args.new_datetime
      return jsonResponse({
        ok: true,
        data: { session: { ...sessions.sessions[0], start: updatedStart } },
      })
    })
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/demo-config')) return jsonResponse(config)
      if (url.endsWith('/tools/list_students')) return jsonResponse({ ok: true, data: students })
      if (url.endsWith('/tools/list_sessions')) {
        return jsonResponse({ ok: true, data: { sessions: [{ ...sessions.sessions[0], start: updatedStart }] } })
      }
      if (url.endsWith('/tools/reschedule_session')) {
        const request = JSON.parse(String(init?.body)) as { args: { new_datetime: string } }
        updatedStart = request.args.new_datetime
        return jsonResponse({
          ok: true,
          data: { session: { ...sessions.sessions[0], start: updatedStart } },
        })
      }
      return jsonResponse({ detail: `Unexpected test request: ${url}` }, 404)
    })
    const user = userEvent.setup()
    renderWithProviders(
      <MemoryRouter initialEntries={['/sessions']}>
        <Routes><Route path="/sessions" element={<SessionsPage />} /></Routes>
      </MemoryRouter>,
    )

    await screen.findByText('S001')
    await user.click(screen.getByRole('button', { name: /reschedule/i }))
    fireEvent.change(screen.getByLabelText('New date and time'), {
      target: { value: '2026-12-28T17:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Review request' }))
    await user.click(await screen.findByRole('button', { name: 'Submit reschedule' }))

    await waitFor(() => {
      expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/tools/reschedule_session'))).toHaveLength(1)
    })
    expect(await screen.findByText(/Reschedule accepted/)).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/tools/list_sessions'))).toHaveLength(2)
  })

  it('opens and closes responsive navigation through its keyboard-accessible controls', async () => {
    setApiMock()
    const user = userEvent.setup()
    renderWithProviders(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<div>Overview content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    const sidebar = document.querySelector('aside.sidebar')
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    expect(sidebar).toHaveClass('mobile-open')
    await user.click(screen.getByRole('link', { name: 'Student Directory' }))
    await waitFor(() => expect(sidebar).not.toHaveClass('mobile-open'))
  })
})
