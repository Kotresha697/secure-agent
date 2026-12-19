import { z } from 'zod'
import type { DemoConfig, JsonSchema, ToolDefinition } from '@/types/api'
import { dateTimeLocalToIso } from '@/lib/utils'

export type FormValues = Record<string, string>

export function normalizeFormValues(values: Record<string, unknown>): FormValues {
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
}

export function effectiveSchema(schema: JsonSchema) {
  return schema.anyOf?.find((item) => item.type !== 'null') ?? schema
}

export function buildValidationSchema(definition: ToolDefinition) {
  const required = new Set(definition.parameters.required ?? [])
  return z.record(z.string(), z.string()).superRefine((values, context) => {
    for (const [name, rawSchema] of Object.entries(definition.parameters.properties ?? {})) {
      const schema = effectiveSchema(rawSchema)
      const value = values[name] ?? ''
      if (required.has(name) && value.trim() === '') {
        context.addIssue({
          code: 'custom',
          path: [name],
          message: 'This field is required.',
        })
      }
      if (value !== '' && (schema.type === 'number' || schema.type === 'integer')) {
        const parsed = Number(value)
        if (!Number.isFinite(parsed) || (schema.type === 'integer' && !Number.isInteger(parsed))) {
          context.addIssue({
            code: 'custom',
            path: [name],
            message: schema.type === 'integer' ? 'Enter a whole number.' : 'Enter a valid number.',
          })
        }
      }
    }
  })
}

export function toArguments(
  values: FormValues,
  definition: ToolDefinition,
  config: DemoConfig | undefined,
) {
  const args: Record<string, unknown> = {}
  for (const [name, rawSchema] of Object.entries(definition.parameters.properties ?? {})) {
    const rawValue = values[name] ?? ''
    if (rawValue === '') continue
    const schema = effectiveSchema(rawSchema)
    if (schema.type === 'number' || schema.type === 'integer') {
      args[name] = Number(rawValue)
    } else if (schema.format === 'date-time' && config) {
      args[name] = dateTimeLocalToIso(rawValue, config.now)
    } else {
      args[name] = rawValue
    }
  }
  return args
}
