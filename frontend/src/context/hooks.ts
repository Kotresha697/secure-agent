import { useContext } from 'react'
import { ActivityContext, IdentityContext, ThemeContext } from '@/context/contexts'

export function useIdentity() {
  const value = useContext(IdentityContext)
  if (!value) throw new Error('useIdentity must be used inside AppContextProvider.')
  return value
}

export function useActivity() {
  const value = useContext(ActivityContext)
  if (!value) throw new Error('useActivity must be used inside AppContextProvider.')
  return value
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside AppContextProvider.')
  return value
}
