import { createContext } from 'react'
import type { ActivityEntry, DemoCaller, DemoConfig } from '@/types/api'

export interface IdentityContextValue {
  config: DemoConfig | undefined
  caller: DemoCaller | undefined
  isLoading: boolean
  error: Error | null
  selectCaller: (key: string) => void
  studentId: string
  setStudentId: (id: string) => void
  refreshConfig: () => void
}

export interface ActivityContextValue {
  activity: ActivityEntry[]
  recordActivity: (entry: Omit<ActivityEntry, 'id' | 'observedAt'>) => void
  clearActivity: () => void
}

export type Theme = 'dark' | 'light'

export const IdentityContext = createContext<IdentityContextValue | null>(null)
export const ActivityContext = createContext<ActivityContextValue | null>(null)
export const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void } | null>(null)

export function callerKey(caller: DemoCaller) {
  return `${caller.role}:${caller.caller_id}`
}
