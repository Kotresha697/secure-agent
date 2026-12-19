import type { DemoConfig, ToolCallResult, ToolDefinition } from '@/types/api'
import { ApiError } from '@/types/api'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/$/, '')

async function requestJson(path: string, init?: RequestInit) {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init)
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? error.message : 'The API could not be reached.',
      'network',
    )
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    if (!response.ok) {
      throw new ApiError(`The API returned HTTP ${response.status}.`, 'http', response.status)
    }
    throw new ApiError('The API returned an invalid JSON response.', 'protocol', response.status)
  }

  if (!response.ok) {
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body
        ? String(body.detail)
        : `The API returned HTTP ${response.status}.`
    throw new ApiError(detail, 'http', response.status, undefined, body)
  }
  return { body, status: response.status }
}

export async function fetchDemoConfig(): Promise<DemoConfig> {
  const { body } = await requestJson('/demo-config', { cache: 'no-store' })
  if (
    typeof body !== 'object' ||
    body === null ||
    !('callers' in body) ||
    !Array.isArray(body.callers) ||
    !('now' in body) ||
    typeof body.now !== 'string' ||
    !('timezone' in body) ||
    typeof body.timezone !== 'string' ||
    !('reset_enabled' in body) ||
    typeof body.reset_enabled !== 'boolean'
  ) {
    throw new ApiError('The development configuration response has an unexpected shape.', 'protocol')
  }
  const validCallers = body.callers.every(
    (caller) =>
      typeof caller === 'object' &&
      caller !== null &&
      'caller_id' in caller &&
      typeof caller.caller_id === 'string' &&
      'role' in caller &&
      (caller.role === 'teen' || caller.role === 'parent' || caller.role === 'coach') &&
      'display_name' in caller &&
      typeof caller.display_name === 'string',
  )
  if (!body.callers.length) {
    throw new ApiError('The development API returned no demo identities.', 'protocol')
  }
  if (!validCallers) {
    throw new ApiError('The development configuration contains invalid caller entries.', 'protocol')
  }
  return {
    now: body.now,
    timezone: body.timezone,
    callers: body.callers,
    reset_enabled: body.reset_enabled,
  }
}

export async function fetchTools(): Promise<ToolDefinition[]> {
  const { body } = await requestJson('/tools')
  if (
    typeof body !== 'object' ||
    body === null ||
    !('tools' in body) ||
    !Array.isArray(body.tools)
  ) {
    throw new ApiError('The tool registry response has an unexpected shape.', 'protocol')
  }
  const validTools = body.tools.every(
    (tool) =>
      typeof tool === 'object' &&
      tool !== null &&
      'name' in tool &&
      typeof tool.name === 'string' &&
      'description' in tool &&
      typeof tool.description === 'string' &&
      'parameters' in tool &&
      typeof tool.parameters === 'object' &&
      tool.parameters !== null,
  )
  if (!validTools) {
    throw new ApiError('The tool registry contains an invalid tool definition.', 'protocol')
  }
  return body.tools
}

export async function callTool<T = unknown>(
  name: string,
  callerId: string,
  role: string,
  args: Record<string, unknown>,
): Promise<ToolCallResult<T>> {
  const startedAt = performance.now()
  let response: Awaited<ReturnType<typeof requestJson>>
  try {
    response = await requestJson(`/tools/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caller_id: callerId, role, args }),
    })
  } catch (error) {
    if (error instanceof ApiError) {
      throw new ApiError(
        error.message,
        error.kind,
        error.status,
        error.code,
        error.payload,
        Math.round(performance.now() - startedAt),
        name,
      )
    }
    throw error
  }
  const { body, status } = response
  const durationMs = Math.round(performance.now() - startedAt)

  if (typeof body !== 'object' || body === null || !('ok' in body)) {
    throw new ApiError('The tool returned an unexpected response envelope.', 'protocol', status, undefined, body, durationMs, name)
  }
  if (body.ok !== true) {
    const error =
      'error' in body && typeof body.error === 'object' && body.error !== null
        ? body.error
        : undefined
    const message =
      error && 'message' in error ? String(error.message) : 'The tool request was rejected.'
    const code = error && 'code' in error ? String(error.code) : undefined
    throw new ApiError(message, 'application', status, code, body, durationMs, name)
  }
  if (!('data' in body)) {
    throw new ApiError('The successful tool response did not contain data.', 'protocol', status, undefined, body, durationMs, name)
  }
  return { data: body.data as T, httpStatus: status, durationMs }
}

export async function resetDemo() {
  const { body } = await requestJson('/reset', { method: 'POST' })
  return body
}

export function apiBaseUrl() {
  return API_BASE_URL
}

export function apiRequestUrl(path: string) {
  return new URL(`${API_BASE_URL}${path}`, window.location.origin).toString()
}
