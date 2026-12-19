export type Role = 'teen' | 'parent' | 'coach'

export interface DemoCaller {
  caller_id: string
  role: Role
  display_name: string
}

export interface DemoConfig {
  now: string
  timezone: string
  callers: DemoCaller[]
  reset_enabled: boolean
}

export interface JsonSchema {
  type?: string
  title?: string
  description?: string
  format?: string
  pattern?: string
  enum?: Array<string | number | boolean>
  anyOf?: JsonSchema[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  additionalProperties?: boolean
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: JsonSchema
}

export interface ToolCallResult<T = unknown> {
  data: T
  httpStatus: number
  durationMs: number
}

export interface ActivityEntry {
  id: string
  tool: string
  caller: DemoCaller
  args: Record<string, unknown>
  observedAt: string
  durationMs: number | null
  httpStatus: number | null
  success: boolean
  data?: unknown
  error?: {
    code?: string
    message: string
  }
}

export type ApiErrorKind = 'application' | 'http' | 'network' | 'protocol'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  readonly code?: string
  readonly payload?: unknown
  readonly durationMs?: number
  readonly tool?: string

  constructor(
    message: string,
    kind: ApiErrorKind,
    status?: number,
    code?: string,
    payload?: unknown,
    durationMs?: number,
    tool?: string,
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.payload = payload
    this.durationMs = durationMs
    this.tool = tool
  }
}
