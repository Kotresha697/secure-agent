import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchDemoConfig } from '@/services/api'
import type { ActivityEntry } from '@/types/api'
import { ActivityContext, IdentityContext, ThemeContext, callerKey, type Theme } from '@/context/contexts'

export function AppContextProvider({ children }: PropsWithChildren) {
  const configQuery = useQuery({
    queryKey: ['demo-config'],
    queryFn: fetchDemoConfig,
    refetchInterval: (query) => query.state.status === 'error' ? 5000 : false,
    refetchOnWindowFocus: true,
    retry: (count, error) =>
      count < 1 &&
      error instanceof Error &&
      ('kind' in error
        ? error.kind === 'network' || (error.kind === 'http' && ('status' in error ? Number(error.status) >= 500 : false))
        : false),
  })
  const [selectedKey, setSelectedKey] = useState(
    () => window.sessionStorage.getItem('secureagent-demo-caller') ?? '',
  )
  const [studentId, setStudentId] = useState('')
  const [activity, setActivity] = useState<ActivityEntry[]>([])
  const [theme, setThemeState] = useState<Theme>(() =>
    window.localStorage.getItem('secureagent-theme') === 'light' ? 'light' : 'dark',
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('secureagent-theme', theme)
  }, [theme])

  const caller =
    configQuery.data?.callers.find((item) => callerKey(item) === selectedKey) ??
    configQuery.data?.callers[0]

  const selectCaller = useCallback((key: string) => {
    window.sessionStorage.setItem('secureagent-demo-caller', key)
    setSelectedKey(key)
    setStudentId('')
  }, [])

  const recordActivity = useCallback(
    (entry: Omit<ActivityEntry, 'id' | 'observedAt'>) => {
      setActivity((previous) =>
        [
          {
            ...entry,
            id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
            observedAt: new Date().toISOString(),
          },
          ...previous,
        ].slice(0, 250),
      )
    },
    [],
  )

  const clearActivity = useCallback(() => setActivity([]), [])
  const setTheme = useCallback((nextTheme: Theme) => setThemeState(nextTheme), [])
  const { refetch } = configQuery
  const refreshConfig = useCallback(() => void refetch(), [refetch])

  const identityValue = useMemo(
    () => ({
      config: configQuery.data,
      caller,
      isLoading: configQuery.isLoading,
      error: configQuery.error,
      selectCaller,
      studentId,
      setStudentId,
      refreshConfig,
    }),
    [caller, configQuery.data, configQuery.error, configQuery.isLoading, refreshConfig, selectCaller, studentId],
  )
  const activityValue = useMemo(
    () => ({
      activity: activity.filter((entry) => caller && callerKey(entry.caller) === callerKey(caller)),
      recordActivity,
      clearActivity,
    }),
    [activity, caller, clearActivity, recordActivity],
  )
  const themeValue = useMemo(() => ({ theme, setTheme }), [setTheme, theme])

  return (
    <IdentityContext.Provider value={identityValue}>
      <ActivityContext.Provider value={activityValue}>
        <ThemeContext.Provider value={themeValue}>{children}</ThemeContext.Provider>
      </ActivityContext.Provider>
    </IdentityContext.Provider>
  )
}
