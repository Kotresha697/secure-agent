import { useMutation, useQuery } from '@tanstack/react-query'
import { callTool, fetchTools } from '@/services/api'
import { useActivity, useIdentity } from '@/context/hooks'
import { ApiError } from '@/types/api'
import type { ToolCallResult } from '@/types/api'

export const READ_ONLY_TOOLS = new Set([
  'list_students',
  'get_roadmap',
  'list_sessions',
  'get_progress',
  'search_faqs',
])

export const ACTION_TOOLS = new Set([
  'reschedule_session',
  'escalate_to_coach',
  'log_feedback',
])

function canRetryRead(failureCount: number, error: unknown, tool: string) {
  if (!READ_ONLY_TOOLS.has(tool) || failureCount >= 1) return false
  return error instanceof ApiError && (error.kind === 'network' || (error.kind === 'http' && (error.status ?? 0) >= 500))
}

export function useToolRegistry() {
  return useQuery({
    queryKey: ['tool-registry'],
    queryFn: fetchTools,
    retry: (count, error) =>
      count < 1 &&
      error instanceof ApiError &&
      (error.kind === 'network' || (error.kind === 'http' && (error.status ?? 0) >= 500)),
  })
}

export function useToolQuery<T = unknown>(
  tool: string,
  args: Record<string, unknown>,
  enabled = true,
) {
  const { caller } = useIdentity()
  const { recordActivity } = useActivity()
  return useQuery({
    queryKey: ['tool', caller?.caller_id, caller?.role, tool, args],
    enabled: enabled && Boolean(caller),
    queryFn: async (): Promise<ToolCallResult<T>> => {
      if (!caller) throw new Error('Select a demo caller before using tools.')
      try {
        const result = await callTool<T>(tool, caller.caller_id, caller.role, args)
        recordActivity({
          tool,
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
          tool,
          caller,
          args,
          success: false,
          httpStatus: error instanceof ApiError ? error.status ?? null : null,
          durationMs: error instanceof ApiError ? error.durationMs ?? null : null,
          error: {
            code: error instanceof ApiError ? error.code : undefined,
            message: error instanceof Error ? error.message : 'The request failed.',
          },
        })
        throw error
      }
    },
    retry: (count, error) => canRetryRead(count, error, tool),
  })
}

export function useToolExecution<T = unknown>() {
  const { caller } = useIdentity()
  const { recordActivity } = useActivity()
  return useMutation({
    mutationFn: async ({
      tool,
      args,
    }: {
      tool: string
      args: Record<string, unknown>
    }) => {
      if (!caller) throw new Error('Select a demo caller before using tools.')
      try {
        const result = await callTool<T>(tool, caller.caller_id, caller.role, args)
        recordActivity({
          tool,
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
          tool,
          caller,
          args,
          success: false,
          httpStatus: error instanceof ApiError ? error.status ?? null : null,
          durationMs: error instanceof ApiError ? error.durationMs ?? null : null,
          error: {
            code: error instanceof ApiError ? error.code : undefined,
            message: error instanceof Error ? error.message : 'The request failed.',
          },
        })
        throw error
      }
    },
    retry: (count, error) =>
      canRetryRead(count, error, error instanceof ApiError ? error.tool ?? '' : ''),
  })
}
