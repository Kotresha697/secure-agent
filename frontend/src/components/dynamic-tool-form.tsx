import { useEffect, useMemo, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowUpRight, LoaderCircle } from 'lucide-react'
import type { DemoCaller, DemoConfig, ToolDefinition } from '@/types/api'
import type { Session, Student } from '@/types/data'
import {
  buildValidationSchema,
  effectiveSchema,
  normalizeFormValues,
  toArguments,
  type FormValues,
} from '@/lib/schema-form'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'

export function DynamicToolForm({
  definition,
  caller,
  config,
  students,
  studentId,
  sessions,
  onSubmit,
  onPreview,
  pending,
}: {
  definition: ToolDefinition
  caller: DemoCaller | undefined
  config: DemoConfig | undefined
  studentId?: string
  students: Student[]
  sessions: Session[]
  onSubmit: (args: Record<string, unknown>) => void
  onPreview: (args: Record<string, unknown>) => void
  pending: boolean
}) {
  const validationSchema = useMemo(() => buildValidationSchema(definition), [definition])
  const defaults = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(definition.parameters.properties ?? {}).map((name) => [name, name === 'student_id' ? studentId ?? '' : '']),
      ),
    [definition, studentId],
  )
  const form = useForm<FormValues>({
    resolver: zodResolver(validationSchema),
    defaultValues: defaults,
  })
  useEffect(() => {
    onPreview(toArguments(defaults, definition, config))
  }, [config, defaults, definition, onPreview])

  useEffect(() => {
    form.reset(defaults)
  }, [defaults, form])

  const properties = definition.parameters.properties ?? {}
  const requiredFields = new Set(definition.parameters.required ?? [])

  const submit = form.handleSubmit((values) => {
    onSubmit(toArguments(values, definition, config))
  })

  return (
    <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
      <div className="row-between">
        <div>
          <p className="small subtle">Executing as</p>
          <div className="row mt-1">
            <strong className="body-copy">{caller?.display_name ?? 'No demo caller selected'}</strong>
            <span className="inline-code">{caller?.role ?? 'role unavailable'}</span>
          </div>
        </div>
        <span className="small subtle">Arguments generated from registry schema</span>
      </div>

      <div className="form-grid">
        {Object.entries(properties).map(([name, rawSchema]) => {
          const schema = effectiveSchema(rawSchema)
          const fieldError = form.formState.errors[name]?.message
          const isRequired = requiredFields.has(name)
          const label = schema.title ?? name.replaceAll('_', ' ')
          const registration = form.register(name)
          const common = {
            id: `tool-arg-${name}`,
            'aria-invalid': Boolean(fieldError),
            'aria-describedby': fieldError ? `tool-arg-${name}-error` : undefined,
            ...registration,
            onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
              void registration.onChange(event)
              const nextValues = { ...form.getValues(), [name]: event.currentTarget.value }
              onPreview(toArguments(normalizeFormValues(nextValues), definition, config))
            },
          }
          const studentOptions = name === 'student_id' ? students : []
          const sessionOptions = name === 'session_id'
            ? sessions.filter((item) => item.status === 'scheduled' && (!config || Date.parse(item.start) >= Date.parse(config.now)))
            : []
          const choices = schema.enum
            ? schema.enum.map(String)
            : studentOptions.length
              ? studentOptions.map((student) => student.student_id)
              : name === 'session_id'
                ? Array.from(new Set(sessionOptions.map((session) => session.session_id)))
                : undefined
          const isLongText = name === 'text' || name === 'summary' || name === 'reason'
          const fieldClass = Object.keys(properties).length === 1 ? 'span-2' : ''

          return (
            <div className={`field ${fieldClass}`} key={name}>
              <label className="field-label" htmlFor={common.id}>
                {label}
                {isRequired && <span className="ml-1 text-rose-300" aria-label="required">*</span>}
              </label>
              {choices ? (
                <Select {...common} defaultValue={defaults[name]}>
                  <option value="">{choices.length ? `Select ${label.toLowerCase()}` : 'No upcoming scheduled sessions'}</option>
                  {choices.map((choice) => (
                    <option key={choice} value={choice}>{choice}</option>
                  ))}
                </Select>
              ) : isLongText ? (
                <Textarea {...common} placeholder={schema.description ?? `Enter ${label.toLowerCase()}`} />
              ) : (
                <Input
                  {...common}
                  type={
                    schema.format === 'date-time'
                      ? 'datetime-local'
                      : schema.pattern === '^\\d{4}-\\d{2}-\\d{2}$'
                        ? 'date'
                        : schema.type === 'number' || schema.type === 'integer'
                          ? 'number'
                          : 'text'
                  }
                  step={schema.type === 'integer' ? '1' : schema.type === 'number' ? 'any' : undefined}
                  placeholder={schema.description ?? ''}
                />
              )}
              {schema.description && <span className="field-hint">{schema.description}</span>}
              {fieldError && (
                <span id={`tool-arg-${name}-error`} className="field-hint text-rose-300">
                  {String(fieldError)}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {Object.keys(properties).length === 0 && (
        <p className="small subtle">This tool takes no arguments.</p>
      )}
      <div className="row-between">
        <p className="small subtle">Authorization is checked by the FastAPI backend on every request.</p>
        <Button type="submit" disabled={pending || !caller}>
          {pending ? <LoaderCircle className="animate-spin" size={14} /> : <ArrowUpRight size={14} />}
          {pending ? 'Running…' : 'Run tool'}
        </Button>
      </div>
    </form>
  )
}
