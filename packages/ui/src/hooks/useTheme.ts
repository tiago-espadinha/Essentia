import { useSyncExternalStore } from 'react'
import { currentTheme, currentThemeChoice, subscribeTheme, type Theme, type ThemeChoice } from '../domain/theme'

export function useTheme(): { theme: Theme; choice: ThemeChoice } {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme)
  const choice = useSyncExternalStore(subscribeTheme, currentThemeChoice)
  return { theme, choice }
}
