import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DynamicToolForm } from '@/components/dynamic-tool-form'
import { toArguments } from '@/lib/schema-form'
import type { DemoConfig, ToolDefinition } from '@/types/api'

const config: DemoConfig = {
  now: '2026-12-21T10:00:00+05:30',
  timezone: 'Asia/Kolkata',
  callers: [{ caller_id: 'ST001', role: 'teen', display_name: 'Demo Teen' }],
  reset_enabled: false,
}

const feedbackTool: ToolDefinition = {
  name: 'log_feedback',
  description: 'Record feedback for an authorized student.',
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

describe('DynamicToolForm', () => {
  it('creates required inputs from the published schema and submits their values', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <DynamicToolForm
        definition={feedbackTool}
        caller={config.callers[0]}
        config={config}
        students={[{ student_id: 'ST001', name: 'Demo Teen', grade: 8, coach_id: 'C01', status: 'active' }]}
        sessions={[]}
        onSubmit={onSubmit}
        onPreview={vi.fn()}
        pending={false}
      />,
    )

    await user.selectOptions(screen.getByLabelText(/student id/i), 'ST001')
    await user.type(screen.getByLabelText(/^text/), 'The workshop was helpful.')
    await user.click(screen.getByRole('button', { name: 'Run tool' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        student_id: 'ST001',
        text: 'The workshop was helpful.',
      })
    })
  })

  it('does not submit missing required fields', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <DynamicToolForm
        definition={feedbackTool}
        caller={config.callers[0]}
        config={config}
        students={[]}
        sessions={[]}
        onSubmit={onSubmit}
        onPreview={vi.fn()}
        pending={false}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Run tool' }))

    expect(await screen.findAllByText('This field is required.')).toHaveLength(2)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('serializes date-time input using the backend-provided offset', () => {
    const tool: ToolDefinition = {
      name: 'reschedule_session',
      description: 'Reschedule a session.',
      parameters: {
        type: 'object',
        required: ['new_datetime'],
        properties: { new_datetime: { type: 'string', format: 'date-time' } },
      },
    }

    expect(
      toArguments({ new_datetime: '2026-12-28T17:30' }, tool, config),
    ).toEqual({ new_datetime: '2026-12-28T17:30:00+05:30' })
  })
})
