import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/types/api'
import { callTool, fetchDemoConfig } from '@/services/api'

describe('callTool API contract', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('preserves an empty proxy error response as HTTP failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 502 })))
    await expect(fetchDemoConfig()).rejects.toMatchObject({ kind: 'http', status: 502 })
  })

  it('surfaces application errors even when FastAPI returns HTTP 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ ok: false, error: { code: 'forbidden', message: 'Not authorized.' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    await expect(
      callTool('get_roadmap', 'P001', 'parent', { student_id: 'ST003' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      kind: 'application',
      status: 200,
      code: 'forbidden',
      durationMs: expect.any(Number),
    })
  })

  it('rejects a malformed success envelope instead of returning empty data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )

    await expect(callTool('list_students', 'ST001', 'teen', {})).rejects.toBeInstanceOf(ApiError)
  })
})
