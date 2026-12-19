import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDateTime(value: string, timeZone?: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(date)
}

export function formatDate(value: string, timeZone?: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(timeZone ? { timeZone } : {}),
  }).format(date)
}

export function toPrettyJson(value: unknown) {
  return JSON.stringify(value, null, 2)
}

export function dateTimeLocalToIso(value: string, referenceTime: string) {
  const offset = referenceTime.match(/([+-]\d{2}:\d{2}|Z)$/)?.[0]
  if (!offset) throw new Error('The configured reference time has no timezone offset.')
  return `${value}:00${offset === 'Z' ? '+00:00' : offset}`
}

export async function copyText(value: string) {
  if (!navigator.clipboard?.writeText) {
    throw new Error('Clipboard access is unavailable in this browser context.')
  }
  await navigator.clipboard.writeText(value)
}
